"use client";

/**
 * Assistant WorkLog & Reasoning UI (ZCode + T3 Code design):
 * - Reasoning stays collapsed in a calm single-line row while streaming,
 *   showing a live horizontal auto-scrolling & vertically rolling preview of
 *   the latest thought line, and expands on click into a masked scroll box.
 * - Tool calls render as quiet borderless rows with static icons, shimmering
 *   active verbs, clean sans-serif target summaries, and expandable detail cards.
 * - Multi-step work (thinking + tools or 2+ tools) unifies into a single
 *   collapsible group that rolls the active step while running and folds into
 *   a semantic summary ("已思考 · 已查阅 2 项，已执行 1 项 · 耗时 8 秒") on settle.
 */

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTranslation } from "@lynse/core/i18n/react";
import {
  AlertCircle,
  Brain,
  Check,
  ChevronRight,
  CircleStop,
  Copy,
  FileSearch,
  Pencil,
  Plug,
  ScrollText,
  Search,
  SquareTerminal,
  Wrench,
} from "../icons";
import { cn } from "@lynse/ui/lib/utils";
import { ActivityIndicator } from "@lynse/ui/components/ui/activity-indicator";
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

/**
 * Live "running Ns" counter. Ticks once a second while `running` is true;
 * returns null when inactive or missing anchor.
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

const SCROLL_MASK_EDGE_PX = 20;
const SCROLL_MASK_THRESHOLD_PX = 2;

function getVerticalScrollMaskStyle(
  showTop: boolean,
  showBottom: boolean,
): React.CSSProperties | undefined {
  if (!showTop && !showBottom) return undefined;
  const topStop = showTop
    ? `transparent 0px, black ${SCROLL_MASK_EDGE_PX}px`
    : `black 0px, black ${SCROLL_MASK_EDGE_PX}px`;
  const bottomStop = showBottom
    ? `black calc(100% - ${SCROLL_MASK_EDGE_PX}px), transparent 100%`
    : `black calc(100% - ${SCROLL_MASK_EDGE_PX}px), black 100%`;
  const maskImage = `linear-gradient(to bottom, ${topStop}, ${bottomStop})`;
  return {
    WebkitMaskImage: maskImage,
    maskImage,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: "100% 100%",
    maskSize: "100% 100%",
  };
}

/**
 * ZCode-style bottom-following scroll container with dynamic top/bottom fade
 * masks. Pins to the latest output while streaming unless the user scrolls up.
 */
function useBottomFollowingScroll(active: boolean, contentVersion: unknown) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const followingRef = React.useRef(true);
  const [mask, setMask] = React.useState({ top: false, bottom: false });

  const updateMask = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScrollTop <= SCROLL_MASK_THRESHOLD_PX) {
      setMask((prev) => (prev.top || prev.bottom ? { top: false, bottom: false } : prev));
      return;
    }
    const top = el.scrollTop > SCROLL_MASK_THRESHOLD_PX;
    const bottom = el.scrollTop < maxScrollTop - SCROLL_MASK_THRESHOLD_PX;
    setMask((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);

  const sync = React.useCallback(() => {
    const el = scrollRef.current;
    if (el && followingRef.current) el.scrollTop = el.scrollHeight;
    updateMask();
  }, [updateMask]);

  const onScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    followingRef.current = el.scrollHeight - el.clientHeight - el.scrollTop <= 4;
    updateMask();
  }, [updateMask]);

  React.useEffect(() => {
    if (!active) {
      followingRef.current = true;
      setMask({ top: false, bottom: false });
      return;
    }
    sync();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [active, sync]);

  React.useEffect(() => {
    if (active) sync();
  }, [active, contentVersion, sync]);

  return {
    scrollRef,
    contentRef,
    onScroll,
    maskStyle: getVerticalScrollMaskStyle(mask.top, mask.bottom),
  };
}

const SUMMARY_ROLL_TRANSITION = { duration: 0.24, ease: [0.4, 0, 0.2, 1] } as const;

/**
 * ZCode-style vertical rolling transition for single-line live summaries
 * (thinking lines or consecutive tool steps).
 */
function QueuedSummaryLine({
  itemKey,
  enabled,
  children,
}: {
  itemKey: string;
  enabled: boolean;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  if (!enabled || reducedMotion) {
    return <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">{children}</span>;
  }
  return (
    <span className="relative inline-flex min-w-0 max-w-full items-center overflow-hidden align-middle">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={itemKey}
          className="inline-flex min-w-0 max-w-full items-center gap-1.5"
          initial={{ y: "0.75em", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-0.75em", opacity: 0 }}
          transition={SUMMARY_ROLL_TRANSITION}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Strip lightweight Markdown markers (`**`, `#`, `- `, backticks) from one
 * line of thought so single-line previews read like clean prose (T3 Code + ZCode).
 */
function cleanReasoningLine(raw: string): string {
  return raw
    .replace(/^[ \t]*(?:#{1,6}|[-*+]|\d+\.)[ \t]+/u, "")
    .replace(/\*\*([^*]+)\*\*/gu, "$1")
    .replace(/__([^_]+)__/gu, "$1")
    .replace(/`+([^`]*)`+/gu, "$1")
    .replace(/\*\*|~~/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Extract the latest non-empty reasoning line for single-line live tracking. */
export function resolveReasoningStreamingSummary(
  text: string,
): { key: string; text: string } | null {
  const lines = text.replace(/\r\n?/gu, "\n").split("\n");
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const cleaned = cleanReasoningLine(lines[i] ?? "");
    if (cleaned.length > 0) {
      return { key: String(i), text: cleaned };
    }
  }
  return null;
}

const HORIZONTAL_SUMMARY_MASK =
  "linear-gradient(to right, transparent 0, black 14px, black calc(100% - 14px), transparent 100%)";

function getHorizontalMaskStyle(overflowing: boolean): React.CSSProperties | undefined {
  if (!overflowing) return undefined;
  return {
    WebkitMaskImage: HORIZONTAL_SUMMARY_MASK,
    maskImage: HORIZONTAL_SUMMARY_MASK,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: "100% 100%",
    maskSize: "100% 100%",
  };
}

/**
 * Build a semantic WorkLog summary string from tool kinds (T3 Code + ZCode style),
 * e.g. "已查阅 2 项，已执行 1 项" instead of a bare step count.
 */
function buildSemanticWorkSummary(
  tools: ChatToolUse[],
  hasThinking: boolean,
  t: (key: string, params?: Record<string, unknown>) => string,
): string {
  let explore = 0;
  let edit = 0;
  let run = 0;
  for (const tool of tools) {
    const kind = toolKind(tool.name, tool.kindHint);
    if (kind === "read" || kind === "search") explore += 1;
    else if (kind === "edit") edit += 1;
    else run += 1;
  }

  const clauses: string[] = [];
  if (explore > 0) {
    clauses.push(
      explore === 1
        ? t("chat.work_group_explore_one")
        : t("chat.work_group_explore", { count: explore }),
    );
  }
  if (edit > 0) {
    clauses.push(
      edit === 1
        ? t("chat.work_group_edit_one")
        : t("chat.work_group_edit", { count: edit }),
    );
  }
  if (run > 0) {
    clauses.push(
      run === 1
        ? t("chat.work_group_run_one")
        : t("chat.work_group_run", { count: run }),
    );
  }

  const joined = clauses.join(t("chat.work_group_separator"));
  if (hasThinking && joined) {
    return `${t("chat.work_group_thought")} · ${joined}`;
  }
  if (joined) return joined;
  return hasThinking
    ? t("chat.work_group_thought")
    : t("chat.work_summary", { count: tools.length });
}

export interface ThinkingBlockProps {
  text: string;
  active?: boolean;
  startedAt?: number;
  durationMs?: number;
  /** When nested inside a unified WorkLog group, omit the duplicate left guide line. */
  nested?: boolean;
}

/**
 * Collapsible chain-of-thought row (ZCode + T3 Code design):
 * - Stays collapsed in a single clean line while streaming so it never pushes
 *   tools and the reply down or snaps shut at the end.
 * - Shows a static Brain icon + shimmering "正在思考" + live single-line
 *   auto-scrolling preview of the latest thought line while active.
 * - Expands on click into a readable UI-font scroll container with fade masks.
 */
export function ThinkingBlock({
  text,
  active = false,
  startedAt,
  durationMs,
  nested = false,
}: ThinkingBlockProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const wasActive = React.useRef(Boolean(active));
  const [frozenSeconds, setFrozenSeconds] = React.useState<number | null>(() =>
    durationMs != null ? Math.floor(durationMs / 1000) : null,
  );
  const [copied, setCopied] = React.useState(false);
  const [horizontalOverflow, setHorizontalOverflow] = React.useState(false);

  const hScrollRef = React.useRef<HTMLSpanElement | null>(null);
  const hTextRef = React.useRef<HTMLSpanElement | null>(null);
  const { scrollRef, contentRef, onScroll, maskStyle } = useBottomFollowingScroll(open, text);

  React.useEffect(() => {
    if (durationMs != null) {
      setFrozenSeconds(Math.floor(durationMs / 1000));
    }
  }, [durationMs]);

  React.useEffect(() => {
    if (active) {
      setFrozenSeconds(null);
    } else if (wasActive.current && durationMs == null && startedAt != null) {
      setFrozenSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    }
    wasActive.current = Boolean(active);
  }, [active, startedAt, durationMs]);

  const liveSeconds = useElapsedSeconds(startedAt, Boolean(active) && open && startedAt != null);
  const streamingSummary = React.useMemo(
    () => (active && !open ? resolveReasoningStreamingSummary(text) : null),
    [active, open, text],
  );
  const hasVisibleText = React.useMemo(() => text.trim().length > 0, [text]);

  React.useEffect(() => {
    const viewport = hScrollRef.current;
    if (!viewport || !streamingSummary?.text) return;
    const sync = () => {
      const overflowing = viewport.scrollWidth > viewport.clientWidth + 1;
      setHorizontalOverflow((prev) => (prev === overflowing ? prev : overflowing));
      viewport.scrollLeft = viewport.scrollWidth;
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(viewport);
    if (hTextRef.current) observer.observe(hTextRef.current);
    return () => observer.disconnect();
  }, [streamingSummary?.text]);

  if (!hasVisibleText && !active) return null;

  const resolvedSeconds = active
    ? liveSeconds
    : (frozenSeconds ?? (durationMs != null ? Math.floor(durationMs / 1000) : null));
  const durationLabel =
    resolvedSeconds != null && resolvedSeconds >= 1
      ? t("chat.thinking_duration_seconds", { seconds: resolvedSeconds })
      : t("chat.thinking_duration_few_seconds");

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text || copied) return;
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full min-w-0">
      <div className="flex w-full min-w-0 items-center justify-between gap-2 py-0.5 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={
            active && !open
              ? t("chat.thinking_active")
              : `${t("chat.thought_process")} ${durationLabel}`
          }
          className="group/reasoning inline-flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          {!nested && (
            <Brain className="size-3.5 shrink-0 text-muted-foreground group-hover/reasoning:text-foreground" />
          )}
          {active && !open ? (
            <>
              <span className="shrink-0 whitespace-nowrap font-normal text-foreground/85 chat-live-shimmer">
                {t("chat.thinking_active")}
              </span>
              {streamingSummary && (
                <span
                  ref={hScrollRef}
                  className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-muted-foreground/70"
                  style={getHorizontalMaskStyle(horizontalOverflow)}
                >
                  <QueuedSummaryLine itemKey={streamingSummary.key} enabled>
                    <span ref={hTextRef} className="inline-block min-w-max">
                      {streamingSummary.text}
                    </span>
                  </QueuedSummaryLine>
                </span>
              )}
            </>
          ) : (
            <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap">
              <span className="font-normal text-foreground/80">{t("chat.thought_process")}</span>
              <span className="text-muted-foreground/65">{durationLabel}</span>
            </span>
          )}
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/60 transition-all duration-200",
              open
                ? "rotate-90 opacity-100"
                : "opacity-0 group-hover/reasoning:opacity-100 group-focus-visible/reasoning:opacity-100",
            )}
          />
        </button>

        {open && hasVisibleText && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-3xs text-muted-foreground/70 hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            title={copied ? t("chat.copied") : t("chat.copy_thought")}
            aria-label={copied ? t("chat.copied") : t("chat.copy_thought")}
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            <span>{copied ? t("chat.copied") : t("chat.copy_thought")}</span>
          </button>
        )}
      </div>

      {open && hasVisibleText && (
        <div className="pt-1.5">
          <div
            ref={scrollRef}
            onScroll={onScroll}
            style={maskStyle}
            className={cn(
              "max-h-60 overflow-y-auto text-xs text-muted-foreground/85",
              !nested && "ml-1.5 border-l border-border/70 pl-3.5",
            )}
          >
            <div
              ref={contentRef}
              className="min-w-0 whitespace-pre-wrap break-words leading-relaxed select-text"
            >
              {text}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** One tool activity row: static icon + verb (shimmer when running) + clean sans summary + expandable card. */
function ToolChip({ tool }: { tool: ChatToolUse }) {
  const { t } = useTranslation();
  const kind = toolKind(tool.name, tool.kindHint);
  const Icon = KIND_ICON[kind];
  const running = tool.state === "running";
  const failed = tool.state === "error";
  const elapsed = useElapsedSeconds(tool.startedAt, running);
  const [detailOpen, setDetailOpen] = React.useState(false);

  const primaryLabel = tool.summary || tool.name;
  const hasDistinctName = Boolean(tool.summary && tool.summary !== tool.name);
  const hasDetails = Boolean(tool.input || tool.output || hasDistinctName);
  const verbText = running ? t(`chat.tool_running_${kind}`) : t(`chat.tool_${kind}`);

  const rowContent = (
    <>
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          failed ? "text-destructive" : "text-muted-foreground",
        )}
      />
      <span
        className={cn(
          "shrink-0 whitespace-nowrap font-normal",
          running
            ? "text-foreground/85 chat-live-shimmer"
            : failed
              ? "text-destructive"
              : "text-muted-foreground",
        )}
      >
        {verbText}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          tool.summary ? "text-foreground/85" : "text-muted-foreground/75",
        )}
        title={primaryLabel}
      >
        {primaryLabel}
      </span>
      {running && elapsed != null && elapsed >= 2 ? (
        <span className="shrink-0 tabular-nums text-2xs text-muted-foreground/70">
          {formatDurationSeconds(elapsed, t)}
        </span>
      ) : null}
      {failed ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-2xs text-destructive">
          <span>{t("chat.work_tool_failed_badge")}</span>
          <AlertCircle className="size-3.5 shrink-0 text-destructive" aria-label={t("chat.tool_failed")} />
        </span>
      ) : null}
      {hasDetails && (
        <ChevronRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground/55 transition-all duration-200",
            detailOpen
              ? "rotate-90 opacity-100"
              : "opacity-0 group-hover/tool-row:opacity-100 group-focus-visible/tool-row:opacity-100",
          )}
        />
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
          className="group/tool-row flex w-full items-center gap-1.5 rounded-md py-0.5 px-0.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          {rowContent}
        </button>
      ) : (
        <div
          className="group/tool-row flex items-center gap-1.5 py-0.5 px-0.5 text-xs text-muted-foreground"
          aria-label={t("chat.tool_activity", { tool: tool.name })}
        >
          {rowContent}
        </div>
      )}
      {hasDetails && detailOpen && (
        <div className="my-1.5 ml-2 flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/25 px-3 py-2.5 text-[11.5px] text-muted-foreground">
          {hasDistinctName && (
            <div className="font-mono text-2xs text-muted-foreground/75">{tool.name}</div>
          )}
          {tool.input && (
            <div className="min-w-0">
              <div className="mb-1 text-3xs font-medium uppercase tracking-wide text-muted-foreground/65">
                {t("chat.tool_input")}
              </div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-muted/45 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-foreground/85 select-text">
                {tool.input}
              </pre>
            </div>
          )}
          {tool.output && (
            <div className="min-w-0">
              <div className="mb-1 text-3xs font-medium uppercase tracking-wide text-muted-foreground/65">
                {t("chat.tool_output")}
              </div>
              <pre
                className={cn(
                  "max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-lg px-2.5 py-1.5 font-mono text-[11px] leading-relaxed select-text",
                  tool.state === "error"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted/45 text-foreground/85",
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

/** Single-line rolling preview for a live active tool inside a collapsed group header. */
function LiveToolHeaderContent({ tool }: { tool: ChatToolUse }) {
  const { t } = useTranslation();
  const kind = toolKind(tool.name, tool.kindHint);
  const Icon = KIND_ICON[kind];
  const running = tool.state === "running";
  const failed = tool.state === "error";
  const primaryLabel = tool.summary || tool.name;
  const verbText = running ? t(`chat.tool_running_${kind}`) : t(`chat.tool_${kind}`);

  return (
    <QueuedSummaryLine itemKey={`${tool.id}:${tool.state}`} enabled={running}>
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          failed ? "text-destructive" : "text-muted-foreground",
        )}
      />
      <span
        className={cn(
          "shrink-0 whitespace-nowrap font-normal",
          running
            ? "text-foreground/85 chat-live-shimmer"
            : failed
              ? "text-destructive"
              : "text-foreground/80",
        )}
      >
        {verbText}
      </span>
      <span className="min-w-0 truncate text-muted-foreground/80" title={primaryLabel}>
        {primaryLabel}
      </span>
    </QueuedSummaryLine>
  );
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
 * WorkLog tool-call group (ZCode ConsecutiveSummaryGroup + T3 work-live style):
 * - Single live tool renders directly as one clean row.
 * - Multiple live tools collapse into a rolling single-line header showing the
 *   currently active step, expandable on click with vertical fade masks.
 * - Once settled, auto-folds into a concise semantic summary bar.
 */
export const ToolActivity = React.memo(function ToolActivity({
  tools,
  settled = false,
  startedAt,
  completedAt,
  stopped = false,
}: ToolActivityProps) {
  return (
    <WorkLogGroup
      tools={tools}
      settled={settled}
      startedAt={startedAt}
      completedAt={completedAt}
      stopped={stopped}
    />
  );
});

export interface AssistantWorkTimelineProps {
  thinking?: string;
  thinkingActive?: boolean;
  thinkingStartedAt?: number;
  thinkingDurationMs?: number;
  tools?: ChatToolUse[];
  settled?: boolean;
  startedAt?: number;
  completedAt?: number;
  stopped?: boolean;
}

/**
 * Unified assistant work timeline (ZCode + T3 Code):
 * Combines chain-of-thought reasoning and tool execution into one coherent
 * WorkLog so thinking and tool calls never fight as disconnected widgets.
 */
export const AssistantWorkTimeline = React.memo(function AssistantWorkTimeline({
  thinking,
  thinkingActive = false,
  thinkingStartedAt,
  thinkingDurationMs,
  tools,
  settled = false,
  startedAt,
  completedAt,
  stopped = false,
}: AssistantWorkTimelineProps) {
  const hasThinking = Boolean(thinking?.trim() || thinkingActive);
  const toolList = tools ?? [];
  const hasTools = toolList.length > 0;

  if (!hasThinking && !hasTools) return null;

  if (hasThinking && !hasTools) {
    return (
      <ThinkingBlock
        text={thinking ?? ""}
        active={thinkingActive}
        startedAt={thinkingStartedAt}
        durationMs={thinkingDurationMs}
      />
    );
  }

  return (
    <WorkLogGroup
      thinking={hasThinking ? thinking : undefined}
      thinkingActive={thinkingActive}
      thinkingStartedAt={thinkingStartedAt}
      thinkingDurationMs={thinkingDurationMs}
      tools={toolList}
      settled={settled}
      startedAt={startedAt}
      completedAt={completedAt}
      stopped={stopped}
    />
  );
});

interface WorkLogGroupProps {
  thinking?: string;
  thinkingActive?: boolean;
  thinkingStartedAt?: number;
  thinkingDurationMs?: number;
  tools: ChatToolUse[];
  settled?: boolean;
  startedAt?: number;
  completedAt?: number;
  stopped?: boolean;
}

function WorkLogGroup({
  thinking,
  thinkingActive = false,
  thinkingStartedAt,
  thinkingDurationMs,
  tools,
  settled = false,
  startedAt,
  completedAt,
  stopped = false,
}: WorkLogGroupProps) {
  const { t } = useTranslation();
  const hasThinking = Boolean(thinking?.trim() || thinkingActive);
  const [open, setOpen] = React.useState(false);
  const userToggled = React.useRef(false);
  const wasSettled = React.useRef(settled);

  const hasRunning = tools.some((tool) => tool.state === "running");
  const isLive = !settled && (hasRunning || thinkingActive);
  const failedCount = tools.filter((tool) => tool.state === "error").length;

  React.useEffect(() => {
    if (settled && !wasSettled.current && !userToggled.current) {
      setOpen(false);
    }
    wasSettled.current = settled;
  }, [settled]);

  const { scrollRef, contentRef, onScroll, maskStyle } = useBottomFollowingScroll(
    open,
    `${tools.length}:${tools.at(-1)?.state ?? ""}:${thinking?.length ?? 0}`,
  );

  const liveElapsed = useElapsedSeconds(startedAt, isLive);
  const settledSeconds =
    settled && startedAt != null && completedAt != null
      ? Math.max(0, Math.floor((completedAt - startedAt) / 1000))
      : null;
  const displaySeconds = settled ? settledSeconds : liveElapsed;
  const durationLabel =
    displaySeconds != null && displaySeconds >= 1
      ? formatDurationSeconds(displaySeconds, t)
      : null;

  const activeTool = React.useMemo(
    () => tools.findLast((tool) => tool.state === "running") ?? tools.at(-1),
    [tools],
  );
  const thinkingPreview = React.useMemo(
    () => (thinkingActive && thinking ? resolveReasoningStreamingSummary(thinking) : null),
    [thinkingActive, thinking],
  );

  // Single tool with no reasoning while running: render directly as one quiet row.
  if (!hasThinking && tools.length === 1 && !settled) {
    return (
      <div className="w-full py-0.5">
        <ToolChip tool={tools[0]!} />
      </div>
    );
  }

  const semanticSummary = buildSemanticWorkSummary(tools, hasThinking, t);
  const settledLabel = (() => {
    if (stopped) {
      return durationLabel
        ? `${t("chat.stopped_after", { duration: durationLabel })} · ${semanticSummary}`
        : `${t("chat.stopped")} · ${semanticSummary}`;
    }
    return durationLabel
      ? `${semanticSummary} · ${t("chat.worked_for", { duration: durationLabel })}`
      : semanticSummary;
  })();

  const handleToggle = () => {
    userToggled.current = true;
    setOpen((prev) => !prev);
  };

  // Representative icon for collapsed settled header (Brain if thinking/only think, else latest/last kind).
  const SummaryIcon = hasThinking
    ? Brain
    : activeTool
      ? KIND_ICON[toolKind(activeTool.name, activeTool.kindHint)]
      : Wrench;

  return (
    <div className="w-full py-0.5">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-label={settled ? settledLabel : activeTool ? t("chat.tool_activity", { tool: activeTool.summary || activeTool.name }) : t("chat.thinking_active")}
        className="group/work-header flex w-full items-center gap-1.5 rounded-md py-1 px-0.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
      >
        {!settled && !open ? (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {thinkingActive ? (
              <QueuedSummaryLine itemKey={`think:${thinkingPreview?.key ?? "0"}`} enabled>
                <Brain className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="shrink-0 whitespace-nowrap font-normal text-foreground/85 chat-live-shimmer">
                  {t("chat.thinking_active")}
                </span>
                {thinkingPreview && (
                  <span className="min-w-0 truncate text-muted-foreground/75">
                    {thinkingPreview.text}
                  </span>
                )}
              </QueuedSummaryLine>
            ) : activeTool ? (
              <LiveToolHeaderContent tool={activeTool} />
            ) : null}
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {stopped ? (
              <CircleStop className="size-3.5 shrink-0 text-muted-foreground" />
            ) : failedCount > 0 ? (
              <AlertCircle className="size-3.5 shrink-0 text-destructive" />
            ) : (
              <SummaryIcon className="size-3.5 shrink-0 text-muted-foreground group-hover/work-header:text-foreground" />
            )}
            <span className="min-w-0 truncate font-normal text-foreground/80">
              {settled ? settledLabel : semanticSummary}
            </span>
            {failedCount > 0 && settled && (
              <span className="shrink-0 text-destructive">
                {t("chat.work_summary_failed", { failed: failedCount })}
              </span>
            )}
          </div>
        )}

        {!settled && durationLabel && (
          <span className="ml-auto shrink-0 tabular-nums text-2xs text-muted-foreground/70">
            {durationLabel}
          </span>
        )}
        <ChevronRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground/55 transition-all duration-200",
            settled && !durationLabel && "ml-auto",
            open
              ? "rotate-90 opacity-100"
              : "opacity-0 group-hover/work-header:opacity-100 group-focus-visible/work-header:opacity-100",
          )}
        />
      </button>

      {open && (
        <div
          ref={scrollRef}
          onScroll={onScroll}
          style={maskStyle}
          className="mt-1 max-h-60 overflow-y-auto"
        >
          <div
            ref={contentRef}
            className="ml-1.5 flex flex-col gap-1 border-l border-border/60 pl-3"
          >
            {hasThinking && (
              <ThinkingBlock
                text={thinking ?? ""}
                active={thinkingActive}
                startedAt={thinkingStartedAt}
                durationMs={thinkingDurationMs}
                nested
              />
            )}
            {tools.map((tool) => (
              <ToolChip key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Single unified live/stopped turn status row (ZCode ChatLoading / T3 WorkingTimelineRow style).
 * Shown only when waiting before reasoning/tools/answer start, or when stopped mid-flight.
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
    const duration =
      liveSeconds != null && liveSeconds >= 1
        ? formatDurationSeconds(liveSeconds, t)
        : null;
    return (
      <div
        role="status"
        className="flex items-center gap-2 py-1 text-xs text-muted-foreground"
      >
        <ActivityIndicator className="size-3.5 shrink-0 text-primary" />
        <span className="chat-live-shimmer font-normal text-foreground/85">
          {t("chat.thinking_active")}
        </span>
        {duration && (
          <span aria-hidden="true" className="tabular-nums text-2xs text-muted-foreground/70">
            {duration}
          </span>
        )}
      </div>
    );
  }
  if (stopped) {
    const stoppedSeconds =
      startedAt != null && completedAt != null
        ? Math.max(0, Math.floor((completedAt - startedAt) / 1000))
        : null;
    const duration =
      stoppedSeconds != null && stoppedSeconds >= 1
        ? formatDurationSeconds(stoppedSeconds, t)
        : null;
    return (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground/80">
        <CircleStop className="size-3.5 shrink-0" />
        <span>
          {duration ? t("chat.stopped_after", { duration }) : t("chat.stopped")}
        </span>
      </div>
    );
  }
  return null;
}

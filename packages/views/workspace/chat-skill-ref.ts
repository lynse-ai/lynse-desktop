/**
 * Skill quick prompts carry a machine-facing `[Label](skill://slug)` marker
 * that the backend agent (lynclaw `runtime/skill_directive.py`) picks up for
 * deterministic tool visibility, turn budgets, and guarded routing. The marker
 * must never be user-visible: the composer drops only the prompt body, the
 * marker is re-attached when the message is sent, and rendered surfaces strip
 * it.
 */

// Accept both `skill://` and plural `skills://` on input (ops-authored configs
// occasionally type the plural), and always canonicalize outgoing markers to
// `skill://` to match lynclaw's `_SKILL_MARKER_RE`.
const SKILL_MARKER_PATTERN = /^\[([^\]]*)\]\(skills?:\/\/([^\s)]+)\)[ \t]*/i;

/** Allowlisted built-in skill slugs recognized by lynclaw `SKILL_ROUTING_POLICIES`. */
export const BUILTIN_SKILL_SLUGS = [
  "lynse-meeting-organizer",
  "lynse-visual-summary",
  "lynse-note-review",
  "lynse-schedule",
  "lynse-report",
  "meeting-pipeline",
  "visualize",
  "anysearch",
] as const;

export type BuiltinSkillSlug = (typeof BUILTIN_SKILL_SLUGS)[number];

const BUILTIN_SKILL_SET: ReadonlySet<string> = new Set(BUILTIN_SKILL_SLUGS);

export interface SkillMarker {
  /** Canonical `[Label](skill://slug)` text, re-attached ahead of the body on send. */
  marker: string;
  /** Label inside the brackets, e.g. "Meeting minutes". */
  label: string;
  /** Normalized lowercase skill slug, e.g. "meeting-pipeline". */
  slug: string;
  /** Prompt body without the marker — the only part shown in the UI. */
  body: string;
}

/** Build a canonical `[Label](skill://slug)` directive for a built-in skill. */
export function buildSkillMarker(label: string, slug: BuiltinSkillSlug): string {
  const safeLabel = label.replace(/[\[\]]/g, "").trim() || slug;
  return `[${safeLabel}](skill://${slug})`;
}

/** Check whether a slug belongs to lynclaw's allowlisted built-in skills. */
export function isBuiltinSkillSlug(slug: string): slug is BuiltinSkillSlug {
  return BUILTIN_SKILL_SET.has(slug.trim().toLowerCase());
}

/** Split the leading `skill://` (or `skills://`) marker off a skill prompt; null when none. */
export function extractSkillMarker(text: string): SkillMarker | null {
  const match = SKILL_MARKER_PATTERN.exec(text);
  if (!match) return null;
  const label = (match[1] ?? "").trim();
  const slug = (match[2] ?? "").trim().toLowerCase();
  return {
    marker: `[${label}](skill://${slug})`,
    label,
    slug,
    body: text.slice(match[0].length),
  };
}

/**
 * Infer a built-in lynclaw skill slug for bare-text quick-prompt chips (such
 * as server-configured conversation recommendations that omit an explicit
 * `[Label](skill://slug)` prefix). Returns null for plain LLM tasks like
 * translate or rewrite so only skill-backed chips attach a shortcut.
 *
 * Ordering matters: visual summaries before generic summaries/reports, folder
 * organization before note review (while avoiding false hits on "group
 * takeaways by topic" inside note-review prompts), and reports before bare
 * HTML visualizations.
 */
const VISUAL_SUMMARY_RE =
  /图文|视觉卡片|信息图|海报|infographic|visual\s+summ|text\s+and\s+image\s+summ/i;
const ORGANIZER_ZH_RE =
  /自动分组|重新分组|全部重分|整理分组|会议分组|笔记分组|会议归类|笔记归类|整理文件夹|文件夹整理|归类到.{0,8}(?:文件夹|分组)|(?:给|把).{0,8}(?:会议|笔记).{0,6}(?:分组|归类|分类)/;
const ORGANIZER_TITLE_EN_RE = /\b(?:auto-?group|regroup|groups?|folders?)\b/i;
const ORGANIZER_BODY_EN_RE =
  /\bauto(?:matically)?[\s-]+group\b|\b(?:organize|organise|reorganize|reorganise|sort|classify|categorize|categorise)\b[^.!?]{0,24}\b(?:folders?|groups?|directories)\b/i;
const REPORT_RE =
  /周报|月报|季报|季度报告|html\s*报告|\bhtml\s+report\b|\bweekly\b|\bmonthly\s+report\b|\bquarterly\s+report\b|汇总.{0,12}(?:会议|笔记)|总结.{0,8}会议|\bsummarize\b[^.!?]{0,32}\bmeetings?\b/i;
const MEETING_PIPELINE_RE = /会议纪要|\bmeeting\s+minutes\b/i;
const NOTE_REVIEW_RE =
  /笔记梳理|笔记复盘|梳理.{0,12}笔记|柳比歇夫|\bnote\s+(?:digest|review)\b|\borganize\s+my\s+notes?\b|\breview\s+(?:my\s+|highlights\s+from\s+[\w'\s]*?)?notes?\b/i;
const SCHEDULE_RE =
  /待办|行动项|行动计划|日程|排期|\baction\s+(?:plan|items?)\b|\bto-?do\s+list\b|\bschedule\b/i;
const VISUALIZE_RE = /\bhtml\b|可视化|流程图|架构图/i;
const ANYSEARCH_RE = /联网搜索|网上搜|全网搜|\bweb\s+search\b|\bsearch\s+the\s+web\b/i;

export function inferPromptSkillSlug(title: string, content: string): BuiltinSkillSlug | null {
  const combined = `${title} ${content}`;
  if (VISUAL_SUMMARY_RE.test(combined)) return "lynse-visual-summary";
  if (
    ORGANIZER_ZH_RE.test(combined) ||
    ORGANIZER_TITLE_EN_RE.test(title) ||
    ORGANIZER_BODY_EN_RE.test(combined)
  ) {
    return "lynse-meeting-organizer";
  }
  if (REPORT_RE.test(combined)) return "lynse-report";
  if (MEETING_PIPELINE_RE.test(combined)) return "meeting-pipeline";
  if (NOTE_REVIEW_RE.test(combined)) return "lynse-note-review";
  if (SCHEDULE_RE.test(combined)) return "lynse-schedule";
  if (VISUALIZE_RE.test(combined)) return "visualize";
  if (ANYSEARCH_RE.test(combined)) return "anysearch";
  return null;
}

/**
 * Resolve the skill directive for a quick-prompt chip: explicit leading
 * `[Label](skill://slug)` always wins; otherwise infer a built-in skill from
 * the chip's title + prompt so server recommendations automatically use
 * lynclaw's `skill://` shortcut when backed by a skill.
 */
export function resolveChipSkillMarker(title: string, prompt: string): SkillMarker | null {
  const explicit = extractSkillMarker(prompt);
  if (explicit) return explicit;
  const inferred = inferPromptSkillSlug(title, prompt);
  if (!inferred) return null;
  const label = title.trim() || inferred;
  return {
    marker: buildSkillMarker(label, inferred),
    label,
    slug: inferred,
    body: prompt,
  };
}

/**
 * The composer badge parked by a quick-prompt chip: a skill chip parks its
 * marker (re-attached ahead of the body on send), a plain chip parks only
 * its title — both render as the same accent chip above the composer.
 */
export interface PendingChipBadge {
  /** Badge label shown in the composer chip. */
  label: string;
  /** Full `[Label](skill://slug)` marker when the chip carries a skill ref; null for plain chips (nothing extra is sent). */
  marker: string | null;
}

/** UI-safe text: the body when a marker leads the string, otherwise unchanged. */
export function stripSkillMarker(text: string): string {
  return extractSkillMarker(text)?.body ?? text;
}

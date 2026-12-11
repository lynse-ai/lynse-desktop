"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Globe,
  Image,
  Layers,
  ListChecks,
  ListOrdered,
  Loader2,
  Mic,
  NotePlus,
  Pencil,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Sparkles,
  Square,
  WorkBuddy,
} from "../icons";
import { Button } from "@lynse/ui/components/ui/button";
import { Textarea } from "@lynse/ui/components/ui/textarea";
import { cn } from "@lynse/ui/lib/utils";
import { useAutoScroll } from "@lynse/ui/hooks/use-auto-scroll";
import { ChatReplyBody } from "./chat-reply-body";
import { ChatHumanSupportCard } from "./chat-human-support-card";
import { toast } from "sonner";
import { AssistantAvatar } from "../assistant";
import { getEffectiveEdition } from "@lynse/core/config";
import { useTranslation } from "@lynse/core/i18n/react";
import i18n from "i18next";
import {
  getWorkBuddyToken,
  isWorkBuddyNotBoundError,
  runWorkBuddyAuthorization,
  workbuddyErrorCopy,
} from "@lynse/core/auth/workbuddy";
import { openExternalUrl, getDesktopAppApi } from "../app-update";
import { useNavigation } from "../navigation";
import { useChat } from "../workspace/hooks/use-chat";
import { useChatRecommendations } from "../workspace/hooks/use-chat-recommendations";
import {
  extractSkillMarker,
  resolveChipSkillMarker,
  stripSkillMarker,
  type PendingChipBadge,
} from "../workspace/chat-skill-ref";
import { useInsertConclusion, useNotes, fetchFileDetail } from "../workspace/hooks/use-files";
import { useFolders } from "../workspace/hooks/use-folders";
import { getWorkspaceState } from "../workspace/store";
import {
  getDesktopLocalTranscriptionApi,
  isLocalFileId,
  LOCAL_TRANSCRIPTION_FOLDER_ID,
} from "../workspace/local-transcription";
import { ChatActivity } from "./chat-activity";
import { extractChatTodoTitles } from "../todo/chat-todos";
import { createTodosFromSeeds } from "../todo/create-from-source";
import { ConfirmCard } from "../workspace/confirm-card";
import { hasWorkBuddyAcpBridge, hasWorkBuddyCloudScopes } from "@lynse/core/workbuddy";
import { isFreshlyRevealed } from "../workspace/chat-reveal";
import { ChatAttachments } from "./chat-attachments";
import { ChatImagePicker, ChatImageTray, UserImagePreviews, imageAttachments, attachmentInput, imageCopy, useChatImages } from "./chat-images";
import { ChatConnectionCards } from "./chat-connection-cards";
import { AssistantWorkTimeline, TurnStatusRow } from "./chat-reasoning";
import { FollowUpChips } from "./chat-follow-ups";
import { ChatSources } from "./chat-sources";
import { ChatMessageFeedback } from "./chat-message-feedback";
import {
  mergeContextFileIds,
  type AttachmentDraft,
} from "./chat-attachment-upload";
import { ChatHistorySidebar } from "./chat-history-sidebar";
import { useComposerDraft } from "./use-composer-draft";
import { TitleBarSlot } from "../layout/app-title-bar";
import { MentionChips, MentionPicker } from "./chat-mention-picker";
import {
  activeMentions,
  collectMentionFileIds,
  detectMentionTrigger,
  filterMentionOptions,
  insertMentionText,
  removeMentionText,
  type ChatMention,
  type MentionDetection,
  type MentionOption,
  type MentionTrigger,
} from "./chat-mentions";
import { filterWorkspaceFilesByFolder } from "../workspace/middle-panel/file-list-filter";
import type { WorkspaceItem } from "../workspace/types";
import "./chat-layout.css";

export function ChatPage() {

  // Skill quick prompts hide their `skill://` marker from the composer: the
  // chip drops only the prompt body and the marker waits here until the send
  // re-attaches it, so the backend agent still receives the skill reference.
  // The chip above the composer shows the marker's label while it is pending.
  const [pendingChipBadge, setPendingChipBadge] = useState<PendingChipBadge | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [insertingMessageId, setInsertingMessageId] = useState<string | null>(null);
  const [insertedMessageId, setInsertedMessageId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyOverlay, setHistoryOverlay] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLElement>(null);
  const historyTriggerRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useTranslation();
  const { push } = useNavigation();
  const {
    messages,
    ready: chatReady,
    isLoading,
    conversations,
    activeConversationId,
    activeAssistant,
    workingConversationIds,
    sendMessage,
    clearMessages,
    selectConversation,
    stopStreaming,
    answerConfirm,
    dismissConfirm,
    setActiveAssistant,
  } = useChat();
  const [input, setInput] = useComposerDraft(activeConversationId, activeAssistant);
  const workBuddyEnabled = getEffectiveEdition() === "cn";
  const isWorkBuddy = workBuddyEnabled && activeAssistant === "workbuddy";
  const images = useChatImages(`${activeAssistant}:${activeConversationId ?? "new"}`);
  const isWorkBuddyCloud = isWorkBuddy && hasWorkBuddyAcpBridge();
  const showHistory = historyOpen && (!isWorkBuddy || isWorkBuddyCloud);
  const isEmptyChat = messages.length === 0 && !isLoading;
  const { pinnedToBottom, scrollToBottom } = useAutoScroll(scrollRef, { resetKey: activeConversationId });

  useEffect(() => {
    if (!workBuddyEnabled && activeAssistant === "workbuddy") {
      setActiveAssistant("lynse");
    }
  }, [workBuddyEnabled, activeAssistant, setActiveAssistant]);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const measure = () => setHistoryOverlay(page.clientWidth > 0 && page.clientWidth < 672);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(page);
    window.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  const closeHistory = useCallback(() => {
    historyTriggerRef.current?.focus({ preventScroll: true });
    setHistoryOpen(false);
  }, []);

  const selectHistoryConversation = useCallback((id: string) => {
    selectConversation(id);
    if (historyOverlay) {
      setHistoryOpen(false);
      textareaRef.current?.focus({ preventScroll: true });
    }
  }, [selectConversation, historyOverlay]);

  useEffect(() => {
    if (!showHistory) return;
    const panel = historyRef.current;
    panel?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [showHistory]);

  useEffect(() => {
    if (!showHistory || !historyOverlay) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!historyRef.current?.contains(event.target) && !historyTriggerRef.current?.contains(event.target)) setHistoryOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [showHistory, historyOverlay]);
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);
  const isLegacyWorkBuddy = isWorkBuddyCloud && activeConversation?.provider === "workbuddy" && !activeConversation.workbuddySession;
  // Active conversation's provider drives the per-message label/avatar (one
  // conversation never mixes providers, so a single lookup covers the buffer).
  const activeProvider = activeConversation?.provider;
  const streamingMessageId = isLoading ? messages[messages.length - 1]?.id : undefined;

  // ── WorkBuddy authorization state ───────────────────────
  // The thread needs an authorized ticket; the chat page offers the same
  // browser authorization flow the settings card runs, inline.
  const [wbAuth, setWbAuth] = useState<"unknown" | "ok" | "no">("unknown");
  const [wbAuthorizing, setWbAuthorizing] = useState(false);
  const wbAuthorizeAttemptRef = useRef(0);

  const checkWorkBuddyAuth = useCallback(() => {
    let cancelled = false;
    getWorkBuddyToken()
      .then((info) => {
        if (!cancelled) setWbAuth(info.authorized && !info.expired && (!isWorkBuddyCloud || hasWorkBuddyCloudScopes(info.scope)) ? "ok" : "no");
      })
      .catch((error: unknown) => {
        // Unbound is the normal first-run state, not an error.
        if (!cancelled && !isWorkBuddyNotBoundError(error)) console.warn("[workbuddy-chat] auth check failed", error);
        if (!cancelled) setWbAuth("no");
      });
    return () => {
      cancelled = true;
    };
  }, [isWorkBuddyCloud]);

  useEffect(() => {
    if (!isWorkBuddy) return;
    return checkWorkBuddyAuth();
  }, [isWorkBuddy, checkWorkBuddyAuth]);

  // A turn that failed on authorization flips the banner on immediately.
  useEffect(() => {
    if (isWorkBuddy && messages.findLast((message) => message.role === "assistant")?.workbuddyAuthRequired) setWbAuth("no");
  }, [messages, isWorkBuddy]);

  // Leaving the page cancels a running authorization poll.
  useEffect(
    () => () => {
      wbAuthorizeAttemptRef.current += 1;
    },
    [],
  );

  const startWorkBuddyAuthorize = useCallback(async () => {
    if (wbAuthorizing) return;
    setWbAuthorizing(true);
    const attempt = ++wbAuthorizeAttemptRef.current;
    try {
      // Shared runner (same loop the settings card uses): the poll only
      // resolves once the stored binding actually moves, so the banner flips
      // to "ok" on a real consent, not on a stale pre-existing grant.
      const grant = await runWorkBuddyAuthorization({
        cloud: isWorkBuddyCloud,
        openUrl: (url) => {
          if (getDesktopAppApi()) openExternalUrl(url);
          else window.open(url, "_blank", "noopener");
        },
        isCancelled: () => wbAuthorizeAttemptRef.current !== attempt,
      });
      if (wbAuthorizeAttemptRef.current !== attempt) return;
      if (isWorkBuddyCloud && !hasWorkBuddyCloudScopes(grant.scope)) {
        toast.error(t("workbuddy.cloud_scope_required"));
        setWbAuth("no");
      } else setWbAuth("ok");
    } catch (error) {
      if (wbAuthorizeAttemptRef.current === attempt) {
        console.warn("[workbuddy-chat] authorization did not complete", error);
        // The banner alone used to swallow the reason; surface it like the
        // settings card does.
        const copy = workbuddyErrorCopy(error, "workbuddy.err_failed");
        toast.error(t(copy.key, copy.params));
        setWbAuth("no");
      }
    } finally {
      if (wbAuthorizeAttemptRef.current === attempt) setWbAuthorizing(false);
    }
  }, [wbAuthorizing, isWorkBuddyCloud, t]);

  const cancelWorkBuddyAuthorize = useCallback(() => {
    wbAuthorizeAttemptRef.current += 1;
    setWbAuthorizing(false);
  }, []);

  // Floating quick prompts above the composer: each chip shows a short label
  // but drops the full prompt into the composer for editing before sending —
  // skill prompts carry a `skill://` marker the backend agent picks up and
  // executes, held out of the composer and re-attached at send. The
  // first/third/fifth entries are the cards that used to sit
  // in the middle of the empty state — moved down here.
  //
  // Backend-configured "conversation recommendations" replace the built-ins
  // wholesale whenever the API yields entries; logged out, failures and an
  // intentionally empty config all fall back to the built-ins below. Ops-
  // authored content rides the same pipeline verbatim (plan A): a leading
  // `[Label](skill://slug)` marker makes it a skill chip, otherwise it is a
  // plain prompt.
  const recommendations = useChatRecommendations();
  const serverPrompts: QuickPrompt[] | null = recommendations
    ? recommendations.map((vo) => ({
        key: `rec-${vo.slotNo}`,
        icon: promptIcon(vo.title, vo.content),
        label: vo.title,
        prompt: vo.content,
        // Title-only chip with the accent look; the full promptContent still
        // lands in the composer on click.
        accent: true,
      }))
    : null;
  const quickPrompts = (
    serverPrompts ?? [
      { key: "chat.suggestion_summary", icon: Sparkles, label: t("chat.suggestion_summary"), prompt: t("chat.prompt_summary") },
      { key: "chat.quick_minutes", icon: FileText, label: t("chat.quick_minutes"), prompt: t("chat.prompt_minutes") },
      { key: "chat.quick_visual_summary", icon: Image, label: t("chat.quick_visual_summary"), prompt: t("chat.prompt_visual_summary") },
      { key: "chat.quick_html_report", icon: ScrollText, label: t("chat.quick_html_report"), prompt: t("chat.prompt_html_report") },
      { key: "chat.suggestion_actions", icon: ListChecks, label: t("chat.suggestion_actions"), prompt: t("chat.prompt_actions") },
      { key: "chat.quick_todos", icon: ListOrdered, label: t("chat.quick_todos"), prompt: t("chat.prompt_todos") },
      { key: "chat.suggestion_notes", icon: BookOpen, label: t("chat.suggestion_notes"), prompt: t("chat.prompt_notes") },
      { key: "chat.quick_organize", icon: Layers, label: t("chat.quick_organize"), prompt: t("chat.prompt_organize") },
      { key: "chat.quick_plan", icon: CalendarDays, label: t("chat.quick_plan"), prompt: t("chat.prompt_plan") },
      { key: "chat.quick_translate", icon: Globe, label: t("chat.quick_translate"), prompt: t("chat.prompt_translate") },
      { key: "chat.quick_rewrite", icon: Pencil, label: t("chat.quick_rewrite"), prompt: t("chat.prompt_rewrite") },
    ] as QuickPrompt[]
  ).map((prompt) => {
    // Skill chips surface the marker's label + body: the label renders as the
    // accent-colored skill name, the body as the instruction preview.
    const marker = extractSkillMarker(prompt.prompt);
    return marker
      ? { ...prompt, skill: { label: marker.label, body: marker.body } }
      : prompt;
  });

  // ── @ note / # group mentions ───────────────────────────
  // Stable "end of today" so the notes query key doesn't churn per render
  // (same pattern as the Notes page, which shares this cached query).
  const mentionRangeEnd = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours(),
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }, []);
  const { data: notes } = useNotes({ startTime: "2020-01-01T00:00:00", endTime: mentionRangeEnd });
  const { data: folders } = useFolders();
  const noteList: WorkspaceItem[] = useMemo(() => (Array.isArray(notes) ? notes : []), [notes]);

  // Citation sources from the poll payload are meeting IDs/titles (or, from
  // older builds, empty placeholders rescued via the reply's meeting table).
  // Resolve each against the note list and open it preselected in the notes
  // module — same flow as global search.
  const notesPath = getDesktopLocalTranscriptionApi() ? "/notes" : "/recordings";
  const findSourceNote = useCallback(
    (source: string): WorkspaceItem | undefined => {
      const key = source.trim();
      if (!key) return undefined;
      return (
        noteList.find((note) => note.id === key) ??
        noteList.find((note) => note.title === key) ??
        noteList.find((note) => note.title.includes(key) || key.includes(note.title))
      );
    },
    [noteList],
  );
  // Display label: prefer the matched note's own title — it carries the date
  // prefix titles show everywhere else in the app (e.g. "09-28 需求评审会…").
  const resolveSourceLabel = useCallback(
    (source: string) => findSourceNote(source)?.title ?? source,
    [findSourceNote],
  );
  const handleOpenSource = useCallback(
    (source: string) => {
      const target = findSourceNote(source);
      if (!target) {
        toast(t("chat.source_not_found"));
        return;
      }
      getWorkspaceState().selectItem(target.id, "file", target.title);
      push(notesPath);
    },
    [findSourceNote, notesPath, push, t],
  );

  // ── "Insert reply into notes" targets ───────────────────
  // Each assistant reply can be filed as the summary of the note its turn was
  // about: the target is the single cloud file the user's turn referenced
  // (mentions / attachments, recorded on the user message at send time). No
  // context, several files at once, or a local transcription — none of those
  // resolve to exactly one insertable note, so no button is shown.
  const insertConclusion = useInsertConclusion();
  const insertTargets = useMemo(() => {
    const targets = new Map<string, { fileId: string; teamId?: string }>();
    let contextFileIds: string[] = [];
    for (const message of messages) {
      if (message.role === "user") {
        contextFileIds = message.fileIds ?? [];
        continue;
      }
      if (contextFileIds.length !== 1) continue;
      const fileId = contextFileIds[0]!;
      if (isLocalFileId(fileId)) continue;
      targets.set(message.id, {
        fileId,
        teamId: noteList.find((note) => note.id === fileId)?.teamId,
      });
    }
    return targets;
  }, [messages, noteList]);

  const [mentions, setMentions] = useState<ChatMention[]>([]);
  const [mentionState, setMentionState] = useState<{
    detection: MentionDetection | null;
    index: number;
    /** Token spot dismissed with Esc; stays closed until the typed query changes. */
    dismissed: { trigger: MentionTrigger; start: number; query: string } | null;
  }>({ detection: null, index: 0, dismissed: null });
  const mentionDetection = mentionState.detection;

  const mentionNoteOptions: MentionOption[] = useMemo(
    () =>
      [...noteList]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .filter((note) => note.title.trim())
        .map((note) => ({ kind: "note" as const, id: note.id, title: note.title })),
    [noteList],
  );

  const mentionGroupOptions: MentionOption[] = useMemo(() => {
    const folderList = Array.isArray(folders) ? folders : [];
    const countIn = (folderId: string) => filterWorkspaceFilesByFolder(noteList, folderId).length;
    return [
      ...folderList.map((folder) => ({
        kind: "group" as const,
        id: String(folder.id),
        title: folder.folderName,
        count: countIn(String(folder.id)),
      })),
      // Virtual groups from the notes page filter, so every reachable
      // grouping can be referenced. Trash is excluded on purpose.
      { kind: "group" as const, id: "__uncategorized__", title: t("layout.uncategorized"), count: countIn("__uncategorized__") },
      { kind: "group" as const, id: LOCAL_TRANSCRIPTION_FOLDER_ID, title: t("layout.local_transcriptions"), count: countIn(LOCAL_TRANSCRIPTION_FOLDER_ID) },
    ].filter((group) => group.title.trim());
  }, [folders, noteList, t]);

  const mentionOptions = useMemo(() => {
    if (!mentionDetection) return [];
    const source =
      mentionDetection.trigger === "@" ? mentionNoteOptions : mentionGroupOptions;
    return filterMentionOptions(source, mentionDetection.query).slice(0, 50);
  }, [mentionDetection, mentionNoteOptions, mentionGroupOptions]);

  // Chips follow the text: deleting the `@Title` token by hand removes the
  // reference, so the tray never shows something the message no longer has.
  const activeChips = useMemo(() => activeMentions(mentions, input), [mentions, input]);

  /** Esc-dismissal: reopen only when the query changes or the token is gone. */
  const closeMentionPicker = () =>
    setMentionState((prev) => ({
      detection: null,
      index: 0,
      dismissed: prev.detection
        ? { trigger: prev.detection.trigger, start: prev.detection.start, query: prev.detection.query }
        : prev.dismissed,
    }));

  /** Full reset — used when the picker is retired for good (pick, send). */
  const resetMentionState = () =>
    setMentionState({ detection: null, index: 0, dismissed: null });

  /**
   * Re-evaluate the in-progress `@`/`#` token after caret/input changes.
   * Note: React re-emits `select` after keyboard events, so an Esc dismissal
   * must survive a re-detection of the very same token (see `dismissed`).
   */
  const syncMentionDetection = (value: string, caret: number) => {
    // The WorkBuddy thread has no local note/group context to mention.
    if (isWorkBuddy) return;
    const detection = detectMentionTrigger(value, caret);
    setMentionState((prev) => {
      if (!detection) {
        // Token gone (caret left / trigger deleted): the dismissal no longer
        // applies to anything, so drop it.
        return prev.detection || prev.dismissed
          ? { detection: null, index: 0, dismissed: null }
          : prev;
      }
      const isDismissed =
        prev.dismissed?.trigger === detection.trigger &&
        prev.dismissed.start === detection.start &&
        prev.dismissed.query === detection.query;
      if (isDismissed) {
        return prev.detection ? { detection: null, index: 0, dismissed: prev.dismissed } : prev;
      }
      const sameSpot =
        prev.detection?.trigger === detection.trigger && prev.detection?.start === detection.start;
      return { detection, index: sameSpot ? prev.index : 0, dismissed: null };
    });
  };

  const pickMention = (option: MentionOption) => {
    if (!mentionDetection) return;
    const { text, caret } = insertMentionText({
      text: input,
      detection: mentionDetection,
      title: option.title,
    });
    setInput(text);
    setMentions((prev) =>
      prev.some((m) => m.kind === option.kind && m.id === option.id)
        ? prev
        : [...prev, { kind: option.kind, id: option.id, title: option.title }],
    );
    resetMentionState();
    // Restore focus + caret right after the inserted token; its trailing
    // space keeps the picker from immediately reopening.
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(caret, caret);
    });
  };

  const removeMention = (mention: ChatMention) => {
    setInput((prev) => removeMentionText(prev, mention));
    setMentions((prev) => prev.filter((m) => !(m.kind === mention.kind && m.id === mention.id)));
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  // ── "+" attachment uploads ──────────────────────────────
  // Hidden from the UI until upload is implemented; handlers kept for reuse.
  const [attachmentDrafts, setAttachmentDrafts] = useState<AttachmentDraft[]>([]);
  const hasUploadingAttachments = attachmentDrafts.some((d) => d.status === "uploading");

  const clearAttachmentDrafts = () => {
    setAttachmentDrafts((prev) => {
      for (const draft of prev) {
        if (draft.previewUrl) URL.revokeObjectURL(draft.previewUrl);
      }
      return [];
    });
  };

  const handleSend = (content = input) => {
    const trimmedContent = content.trim();
    if (!chatReady || (!trimmedContent && !images.drafts.length) || isLoading || images.reading) return;
    if (isWorkBuddy) {
      // The WorkBuddy thread has no local context channel (mentions, files):
      // the turn is plain text, authorization is a precondition.
      if (wbAuth !== "ok" || wbAuthorizing || isLegacyWorkBuddy) return;
      sendMessage(trimmedContent);
      setInput("");
      setPendingChipBadge(null);
      return;
    }
    // Wait for in-flight uploads — sending without their fileIds would lose
    // the attachment context silently.
    if (hasUploadingAttachments) return;

    // Referenced notes/groups (still present in the input) become fileIds so
    // the backend scopes its retrieval — groups expand to their member notes.
    // Uploaded attachments join the same context channel.
    const readyAttachments = attachmentDrafts.filter((d) => d.status === "ready" && d.fileId);
    const fileIds = mergeContextFileIds([
      collectMentionFileIds(activeMentions(mentions, input), noteList),
      readyAttachments.map((d) => d.fileId!),
    ]);
    const attachmentMeta = attachmentDrafts
      .filter((d) => d.status !== "error")
      .map((d) => ({ id: d.fileId, name: d.name, type: d.kind }));
    // The composer only ever held the prompt body; a skill badge's marker
    // rides along here so the outgoing message still carries the skill
    // reference. Plain-chip badges carry no marker — nothing extra is sent.
    const body = trimmedContent || imageCopy().prompt;
    const outgoing = pendingChipBadge?.marker
      ? `${pendingChipBadge.marker} ${body}`
      : body;
    if (fileIds.length > 0 || attachmentMeta.length > 0 || images.drafts.length > 0) {
      sendMessage(
        outgoing,
        fileIds.length > 0 ? fileIds : undefined,
        fileIds.length > 0,
        attachmentMeta.length || images.drafts.length ? [...attachmentMeta, ...imageAttachments(images.drafts)] : undefined,
        ...(images.drafts.length ? [attachmentInput(images.drafts)] : []),
      );
    } else {
      sendMessage(outgoing);
    }
    setInput("");
    setPendingChipBadge(null);
    setMentions([]);
    resetMentionState();
    clearAttachmentDrafts();
    images.clear();
  };

  const handleNewChat = () => {
    clearMessages();
    setInput("");
    setPendingChipBadge(null);
    setMentions([]);
    resetMentionState();
    clearAttachmentDrafts();
    images.clear();
    setCopiedMessageId(null);
    setInsertedMessageId(null);
    setInsertingMessageId(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleCopy = async (messageId: string, content: string) => {
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
    } catch {
      // Clipboard permission errors should not interrupt the conversation.
    }
  };

  /** File an assistant reply into the referenced note as a new conclusion. */
  const handleInsertToNote = async (
    messageId: string,
    content: string,
    target: { fileId: string; teamId?: string },
  ) => {
    if (insertingMessageId) return;
    setInsertingMessageId(messageId);
    try {
      // File ids are minted per environment, so a mention captured on another
      // server can look valid here while pointing nowhere — verify the target
      // exists on the signed-in backend before filing, or the insert would
      // "succeed" into an invisible orphan.
      const detail = await fetchFileDetail(target.fileId);
      if (!detail) {
        toast.error(t("chat.insert_target_missing"));
        return;
      }
      await insertConclusion.mutateAsync({
        fileId: target.fileId,
        teamId: target.teamId,
        conclusionText: content,
      });
      setInsertedMessageId(messageId);
      // Naming the target in the toast makes a wrong-environment insert
      // visible at a glance instead of a plain success.
      const title = String(
        detail.originalFilename ?? detail.name ?? detail.filename ?? "",
      ).trim();
      toast.success(
        title ? t("chat.inserted_to_note_title", { title }) : t("chat.inserted_to_note"),
      );
    } catch (error) {
      // Surface the backend's own message (e.g. permission/ownership errors)
      // when it has one; otherwise fall back to the generic locale string.
      const backendMessage = error instanceof Error && error.message ? error.message : "";
      toast.error(backendMessage || t("chat.insert_to_note_failed"));
    } finally {
      setInsertingMessageId(null);
    }
  };

  const handleSelectQuickPrompt = (chip: QuickPrompt) => {
    const resolved = resolveChipSkillMarker(chip.label, chip.prompt);
    const body = resolved?.body ?? chip.prompt;
    // Skill-backed chips (explicit `skill://` markers or inferred
    // built-in skills on server recommendations) park their
    // canonical `[Label](skill://slug)` shortcut to re-attach on
    // send; plain server chips park only their title with no marker.
    setPendingChipBadge(
      resolved
        ? { label: resolved.label, marker: resolved.marker }
        : chip.accent
          ? { label: chip.label, marker: null }
          : null,
    );
    setInput(body);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(body.length, body.length);
    });
  };

  return (
    <div
      ref={pageRef}
      className="chat-page relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-background"
      data-history-open={showHistory}
      data-history-overlay={historyOverlay}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && showHistory) {
          event.preventDefault();
          closeHistory();
        }
      }}
    >
      {/* Page chrome lives in the unified app title bar via the slot:
          the history-drawer toggle on the left of the bar, new-chat on the
          right. Assistant switching lives in the empty-state segmented pill. */}
      <TitleBarSlot
        middleToggle={
          (!isWorkBuddy || isWorkBuddyCloud)
            ? {
                collapsed: !showHistory,
                onToggle: () => setHistoryOpen((open) => !open),
                label: t("chat.history"),
                panelWidth: historyOverlay ? 0 : 224,
                controls: "chat-history",
                triggerRef: historyTriggerRef,
              }
            : undefined
        }
        actions={
          <div className="flex items-center gap-1"><Button variant="ghost" size="sm" onClick={() => push("/memory/manage")}>{t("memory_manager.title")}</Button>{(!isWorkBuddy || isWorkBuddyCloud) ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-8 border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground"
              onClick={handleNewChat}
              title={t("chat.new_chat")}
              aria-label={t("chat.new_chat")}
            >
              <Plus className="size-4" />
            </Button>
          ) : null}</div>
        }
      />

      <aside
        ref={historyRef}
        id="chat-history"
        aria-label={t("chat.history")}
        aria-hidden={!showHistory}
        inert={!showHistory}
        className="chat-history-drawer absolute bottom-0 left-0 top-0 z-20 flex flex-col border-r border-border/60 bg-background"
      >
        <ChatHistorySidebar
          conversations={conversations.filter((c) => isWorkBuddy ? c.provider === "workbuddy" : c.provider !== "workbuddy")}
          activeConversationId={activeConversationId}
          workingConversationIds={workingConversationIds}
          onSelect={selectHistoryConversation}
          onClose={closeHistory}
        />
      </aside>

      <div className="chat-history-offset relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className={cn("relative min-h-0", isEmptyChat ? "flex flex-1 flex-col justify-end" : "flex-1")}>
          <main
            ref={scrollRef}
            className={cn(
              "overflow-y-auto overscroll-contain [scrollbar-gutter:stable]",
              isEmptyChat ? "flex max-h-full w-full flex-col items-center justify-end pt-6 pb-5" : "h-full",
            )}
          >
          {isLegacyWorkBuddy && <p className="mx-auto max-w-4xl px-6 py-3 text-sm text-muted-foreground">{t("workbuddy.cloud_legacy_history")}</p>}
          {isWorkBuddy && wbAuth !== "ok" && (
            <div className={cn("mx-auto w-full px-6", isEmptyChat ? "max-w-3xl pb-4" : "max-w-4xl pt-6")}>
              <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <WorkBuddy className="size-4 text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {t("chat.assistant_workbuddy")}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    {t("chat.workbuddy_not_authorized")}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    {wbAuthorizing ? (
                      <>
                        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Loader2 className="size-3 animate-spin" />
                          {t("chat.workbuddy_authorize_waiting")}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={cancelWorkBuddyAuthorize}
                        >
                          {t("workbuddy.authorize_cancel")}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="sm" className="h-7 px-3 text-xs" onClick={() => void startWorkBuddyAuthorize()}>
                          {t("chat.workbuddy_authorize")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={checkWorkBuddyAuth}
                        >
                          <RefreshCw className="size-3" />
                          {t("chat.workbuddy_recheck")}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          {isEmptyChat ? (
            isWorkBuddy ? (
              <EmptyChat
                icon={<WorkBuddy className="size-10 text-primary/70" />}
                title={t("chat.assistant_workbuddy")}
                hint={t(isWorkBuddyCloud ? "workbuddy.cloud_history_hint" : "chat.workbuddy_history_hint")}
              />
            ) : (
              <EmptyChat />
            )
          ) : (
          <div className="lyse-chat-column mx-auto w-full max-w-4xl space-y-6 px-6 py-6">
            {messages.map((message, index) => {
              const prevUserMessage =
                message.role === "assistant"
                  ? [...messages.slice(0, index)]
                      .reverse()
                      .find((entry) => entry.role === "user" && entry.content.trim().length > 0)
                  : undefined;
              return message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <div className="flex max-w-[78%] flex-col items-end gap-1.5">
                    <UserImagePreviews attachments={message.attachments} />
                    {(message.attachments?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap justify-end gap-1">
                        {message.attachments!.map((attachment, index) => (
                          <span
                            key={attachment.id ?? `${attachment.name}-${index}`}
                            className="flex max-w-44 items-center gap-1 rounded-full border border-background/30 bg-background/15 px-2 py-0.5 text-3xs text-primary-foreground"
                            title={attachment.name}
                          >
                            {attachment.type === "image" ? (
                              <Image className="size-3 shrink-0" />
                            ) : (
                              <FileText className="size-3 shrink-0" />
                            )}
                            <span className="min-w-0 truncate">{attachment.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-6 text-primary-foreground shadow-sm">
                      {stripSkillMarker(message.content)}
                    </div>
                  </div>
                </div>
              ) : (
                <article key={message.id} className="group flex items-start gap-3.5">
                  {activeProvider === "workbuddy" ? (
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <WorkBuddy className="size-4 text-primary" />
                    </span>
                  ) : (
                    <AssistantAvatar size={34} className="mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="text-13 font-semibold tracking-tight text-foreground">
                        {activeProvider === "workbuddy"
                          ? t("chat.assistant_workbuddy")
                          : t("chat.assistant_lynse")}
                      </span>
                      <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-3xs font-medium text-primary">
                        {activeProvider === "workbuddy" ? "WorkBuddy Agent" : t("chat.assistant_badge")}
                      </span>
                    </div>
                    <AssistantMessage
                      message={message}
                      isStreaming={message.id === streamingMessageId}
                      copied={copiedMessageId === message.id}
                      onCopy={() => handleCopy(message.id, message.content)}
                      insertTarget={insertTargets.get(message.id)}
                      insertState={
                        insertingMessageId === message.id
                          ? "inserting"
                          : insertedMessageId === message.id
                            ? "inserted"
                            : "idle"
                      }
                      onInsertToNote={
                        insertTargets.has(message.id)
                          ? () =>
                              void handleInsertToNote(
                                message.id,
                                message.content,
                                insertTargets.get(message.id)!,
                              )
                          : undefined
                      }
                      onAuthorizeWorkBuddy={() => void startWorkBuddyAuthorize()}
                      onConfirmSelect={answerConfirm}
                      onConfirmDismiss={dismissConfirm}
                      resolveSourceLabel={resolveSourceLabel}
                      onOpenSource={handleOpenSource}
                      onPickFollowUp={(question) => handleSend(question)}
                      onRegenerate={
                        !isLoading && prevUserMessage
                          ? () =>
                              sendMessage(
                                prevUserMessage.content,
                                prevUserMessage.fileIds,
                                Boolean(prevUserMessage.fileIds?.length),
                              )
                          : undefined
                      }
                    />
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </main>

          <AnimatePresence>
            {!isEmptyChat && !pinnedToBottom && (
              <motion.button
                type="button"
                onClick={scrollToBottom}
                initial={{ opacity: 0, y: reduceMotion ? 0 : 8, x: "-50%" }}
                animate={{ opacity: 1, y: 0, x: "-50%" }}
                exit={{ opacity: 0, y: reduceMotion ? 0 : 8, x: "-50%" }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute bottom-4 left-1/2 z-10 flex size-8 items-center justify-center rounded-full border border-border/70 bg-background/95 text-muted-foreground shadow-md backdrop-blur transition-colors hover:border-primary/30 hover:text-foreground"
                aria-label={t("chat.scroll_to_bottom")}
              >
                <ArrowDown className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <div
          className={cn(
            "pointer-events-none shrink-0 bg-background/95 dark:bg-background/75 dark:backdrop-blur-xl",
            isEmptyChat ? "flex flex-[1.15] flex-col justify-start pb-6 pt-1" : "pb-3 pt-2",
          )}
        >
          <div className={cn("lyse-chat-column pointer-events-auto mx-auto w-full px-6", isEmptyChat ? "max-w-3xl" : "max-w-4xl")}>
            {!isEmptyChat && !isWorkBuddy && (
              <QuickPromptStrip
                prompts={quickPrompts}
                onSelect={handleSelectQuickPrompt}
                disabled={isLoading}
              />
            )}
            <div className="chat-composer relative rounded-[28px] border">
              {!isWorkBuddy && mentionDetection && (
                <div className="absolute bottom-full left-0 right-0 z-30 mb-2.5">
                  <MentionPicker
                    trigger={mentionDetection.trigger}
                    options={mentionOptions}
                    activeIndex={mentionState.index}
                    onPick={pickMention}
                    onHover={(index) => setMentionState((prev) => ({ ...prev, index }))}
                  />
                </div>
              )}
              {!isWorkBuddy && (
                <MentionChips
                  mentions={activeChips}
                  onRemove={removeMention}
                  skill={pendingChipBadge ? { label: pendingChipBadge.label } : undefined}
                  onRemoveSkill={() => setPendingChipBadge(null)}
                />
              )}
              {!isWorkBuddy && <ChatImageTray images={images} />}
              <div className="flex items-end gap-1.5 px-2.5 py-2">
                {!isWorkBuddy && (
                  <ChatImagePicker
                    key={images.scope}
                    onFiles={(files) => {
                      void images.add(files);
                    }}
                    disabled={images.reading}
                    className="size-9 rounded-full border-0 bg-transparent text-foreground/75 shadow-none hover:bg-muted/80 hover:text-foreground dark:hover:bg-white/[0.08]"
                  />
                )}
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onPaste={isWorkBuddy ? undefined : images.onPaste}
                  onChange={(event) => {
                    const value = event.target.value;
                    setInput(value);
                    // Wiping the draft drops the pending skill marker with it.
                    if (!value.trim()) setPendingChipBadge(null);
                    syncMentionDetection(value, event.target.selectionStart ?? value.length);
                  }}
                  onSelect={(event) => {
                    const target = event.currentTarget;
                    syncMentionDetection(target.value, target.selectionStart ?? target.value.length);
                  }}
                  onKeyDown={(event) => {
                    if (mentionDetection && mentionOptions.length > 0) {
                      if (event.key === "ArrowDown") {
                        event.preventDefault();
                        setMentionState((prev) => ({
                          ...prev,
                          index: (prev.index + 1) % mentionOptions.length,
                        }));
                        return;
                      }
                      if (event.key === "ArrowUp") {
                        event.preventDefault();
                        setMentionState((prev) => ({
                          ...prev,
                          index: (prev.index - 1 + mentionOptions.length) % mentionOptions.length,
                        }));
                        return;
                      }
                      if (event.key === "Enter" || event.key === "Tab") {
                        event.preventDefault();
                        pickMention(mentionOptions[mentionState.index] ?? mentionOptions[0]!);
                        return;
                      }
                      if (event.key === "Escape") {
                        event.preventDefault();
                        closeMentionPicker();
                        return;
                      }
                    }
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={t("chat.page_placeholder")}
                  className="max-h-40 min-h-9 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-[7px] text-[14px] leading-[22px] text-foreground shadow-none placeholder:text-muted-foreground/55 focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
                  // Stays editable while a response streams so the user can
                  // pre-type; sending is what's blocked (button + handleSend).
                  rows={1}
                  autoFocus
                />
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full border-0 bg-transparent text-foreground/75 shadow-none transition-[color,background-color,transform] duration-150 hover:bg-muted/80 hover:text-foreground active:scale-[0.96] dark:hover:bg-white/[0.08]"
                    title={t("chat.microphone")}
                    aria-label={t("chat.microphone")}
                  >
                    <Mic className="size-[18px]" strokeWidth={1.75} />
                  </Button>
                  {isLoading ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9 rounded-full border-primary/25 bg-primary/10 text-primary shadow-none transition-[color,background-color,border-color,transform] duration-150 hover:bg-primary/15 active:scale-[0.96]"
                      onClick={stopStreaming}
                      title={t("chat.stop")}
                      aria-label={t("chat.stop")}
                    >
                      <Square className="size-3.5 fill-current" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="icon"
                      className="size-9 rounded-full bg-primary text-primary-foreground shadow-sm transition-[color,background-color,opacity,transform] duration-150 hover:bg-primary/90 active:scale-[0.96] disabled:bg-primary/15 disabled:text-primary/45 disabled:opacity-100 disabled:shadow-none dark:disabled:bg-primary/20 dark:disabled:text-primary/45"
                      onClick={() => handleSend()}
                      disabled={
                        !chatReady ||
                        (!input.trim() && !images.drafts.length) ||
                        images.reading ||
                        hasUploadingAttachments ||
                        (isWorkBuddy && (wbAuth !== "ok" || wbAuthorizing || isLegacyWorkBuddy))
                      }
                      title={t("chat.send")}
                      aria-label={t("chat.send")}
                    >
                      <ArrowUp className="size-[18px]" strokeWidth={2} />
                    </Button>
                  )}
                </div>
              </div>
            </div>
            {isEmptyChat && workBuddyEnabled && (
              <div className="mt-3.5 flex justify-center">
                <div
                  role="group"
                  aria-label={t("chat.switch_assistant")}
                  className="inline-flex items-center rounded-full border border-border/60 bg-muted/55 p-0.5 shadow-2xs"
                >
                  <button
                    type="button"
                    disabled={isLoading}
                    aria-pressed={!isWorkBuddy}
                    onClick={() => setActiveAssistant("lynse")}
                    className={cn(
                      "rounded-full px-3.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                      !isWorkBuddy
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t("chat.assistant_lynse")}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    aria-pressed={isWorkBuddy}
                    onClick={() => setActiveAssistant("workbuddy")}
                    className={cn(
                      "rounded-full px-3.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-150",
                      isWorkBuddy
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(hasWorkBuddyAcpBridge() ? "chat.assistant_workbuddy_cloud" : "chat.assistant_workbuddy")}
                  </button>
                </div>
              </div>
            )}
            {isEmptyChat && !isWorkBuddy && (
              <QuickPromptStrip
                prompts={quickPrompts}
                onSelect={handleSelectQuickPrompt}
                disabled={isLoading}
                centered
                className="mt-3.5 mb-0"
              />
            )}
            <p className="mt-2.5 text-center text-3xs text-muted-foreground/55 select-none">
              {!chatReady
                ? t("workspace.loading")
                : isLoading
                  ? t("chat.responding")
                  : hasUploadingAttachments
                    ? t("chat.attachment_uploading")
                    : t("chat.disclaimer")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface QuickPrompt {
  key: string;
  icon: ComponentType<{ className?: string }>;
  /** Short chip text shown in the strip. */
  label: string;
  /** Full text source for the chip; skill prompts carry a `skill://` marker that is stripped before the composer shows it and re-attached on send. */
  prompt: string;
  /** Server recommendation chip: renders an accent icon (the title stays plain; the full prompt still lands in the composer on click). */
  accent?: boolean;
  /** Marker label + body for skill chips: rendered as accent skill name + instruction preview. */
  skill?: { label: string; body: string };
}

/**
 * Ops-configured recommendation chips arrive as bare text, so the icon is
 * derived from the chip's own words instead of one strip-wide sparkle.
 * Ordered most-specific first — "图文总结" also says 总结 and "HTML 报告"
 * also says 报告, so those must win before the generic document match;
 * keywords cover both zh and en authoring. Unmatched chips keep Sparkles.
 */
const PROMPT_ICON_RULES: Array<[RegExp, ComponentType<{ className?: string }>]> = [
  [/图文|卡片|海报|infographic|visual/i, Image],
  [/html|网页|页面/i, ScrollText],
  [/周报|日报|纪要|总结|摘要|summary|minutes|report|recap/i, FileText],
  [/翻译|translate/i, Globe],
  [/重写|改写|润色|rewrite|polish/i, Pencil],
  [/行动|待办|todo|action/i, ListChecks],
  [/日程|计划|安排|schedule|calendar|plan/i, CalendarDays],
  [/笔记|notes?\b/i, BookOpen],
  [/分组|整理|梳理|归类|分类|organize|group/i, Layers],
  [/查找|搜索|find|search/i, Search],
];

/** Pick the chip icon from its own text; falls back to Sparkles. */
function promptIcon(title: string, content: string): ComponentType<{ className?: string }> {
  const text = `${title} ${content}`;
  return PROMPT_ICON_RULES.find(([pattern]) => pattern.test(text))?.[1] ?? Sparkles;
}

/**
 * Floating quick-prompt chips anchored right above the composer: one row,
 * horizontally scrollable, each dropping a frequently typed question into
 * the composer for editing before sending. Dims (without collapsing) while
 * a reply is streaming so the composer height stays stable. The row hides
 * its scrollbar, so chevron buttons on each overflowing edge do the
 * scrolling with the mouse; each button only shows while that side actually
 * has more content.
 */
function QuickPromptStrip({
  prompts,
  onSelect,
  disabled,
  centered,
  className,
}: {
  prompts: QuickPrompt[];
  onSelect: (chip: QuickPrompt) => void;
  disabled?: boolean;
  centered?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft < maxScroll - 1);
  }, []);

  useEffect(() => {
    const el = stripRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState]);

  // Re-check after every render: locale switches and container resizes swap
  // chip widths without firing the observer's initial snapshot again.
  useEffect(updateScrollState);

  const scrollStrip = (direction: 1 | -1) => {
    stripRef.current?.scrollBy({
      left: direction * Math.max(stripRef.current.clientWidth * 0.75, 180),
      behavior: "smooth",
    });
  };

  // Fade only the edges that hide overflow, so the mask follows the arrows.
  const maskImage = canScrollLeft
    ? canScrollRight
      ? "linear-gradient(to right, transparent, black 6%, black 94%, transparent)"
      : "linear-gradient(to right, transparent, black 6%)"
    : canScrollRight
      ? "linear-gradient(to right, black 92%, transparent)"
      : undefined;

  return (
    <div
      className={cn(
        "mb-2 flex items-center gap-1 transition-opacity duration-200",
        disabled ? "pointer-events-none opacity-40" : "opacity-100",
        className,
      )}
    >
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollStrip(-1)}
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted/40 text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
          title={t("chat.prompts_previous")}
          aria-label={t("chat.prompts_previous")}
        >
          <ChevronLeft className="size-3.5" />
        </button>
      )}
      <div
        ref={stripRef}
        onScroll={updateScrollState}
        className={cn(
          "no-scrollbar -mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-0.5",
          centered && !canScrollLeft && !canScrollRight && "justify-center",
        )}
        style={maskImage ? { maskImage, WebkitMaskImage: maskImage } : undefined}
      >
        {prompts.map((prompt) => (
          <button
            key={prompt.key}
            type="button"
            onClick={() => onSelect(prompt)}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground transition-all duration-150 hover:bg-muted/80 hover:text-foreground active:scale-[0.98]"
          >
            {prompt.skill ? (
              // Skill chip: layered-skill glyph + accent skill name + plain
              // instruction preview, mirroring the reference recommendation
              // cards (icon and name carry the accent, body stays neutral).
              <>
                <Layers className="size-3.5 shrink-0 text-primary" />
                <span className="whitespace-nowrap font-medium text-primary">
                  {prompt.skill.label}
                </span>
                <span className="max-w-48 truncate whitespace-nowrap text-foreground/75">
                  {prompt.skill.body}
                </span>
              </>
            ) : (
              <>
                {/* Server recommendations keep the accent icon (topic-derived)
                but a plain title — no preview text; the full prompt lands in
                the composer on click. */}
                <prompt.icon
                  className={`size-3.5 shrink-0 ${prompt.accent ? "text-primary" : "text-muted-foreground/70"}`}
                />
                <span className="whitespace-nowrap">{prompt.label}</span>
              </>
            )}
          </button>
        ))}
      </div>
      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollStrip(1)}
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted/40 text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
          title={t("chat.prompts_next")}
          aria-label={t("chat.prompts_next")}
        >
          <ChevronRight className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function EmptyChat({
  icon,
  title,
  hint,
}: {
  icon?: ReactNode;
  title?: string;
  hint?: string;
} = {}) {
  const { t } = useTranslation();

  return (
    <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center justify-center overflow-hidden px-6 py-2 text-center">
      {icon ?? <AssistantAvatar size={64} className="relative mb-3" />}
      <h1 className="relative text-2xl font-semibold tracking-tight text-foreground">
        {title ?? t("chat.welcome_title")}
      </h1>
      <p className="relative mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
        {hint ?? t("chat.page_description")}
      </p>
    </div>
  );
}

/**
 * Collapsed citation strip lives in `chat-sources.tsx` (shared with the side
 * panel); this page wires its label resolution and open-jump behavior.
 */

interface AssistantMessageProps {
  message: ReturnType<typeof useChat>["messages"][number];
  isStreaming: boolean;
  copied: boolean;
  onCopy: () => void;
  /**
   * The note this reply can be filed under (single cloud file the turn
   * referenced). When absent the insert button is not rendered — a summary
   * must belong to exactly one note, so multi-file or context-less turns
   * offer nothing to insert into.
   */
  insertTarget?: { fileId: string; teamId?: string };
  insertState?: "idle" | "inserting" | "inserted";
  onInsertToNote?: () => void;
  /** Shown on a WorkBuddy auth-failure bubble instead of the error text. */
  onAuthorizeWorkBuddy?: () => void;
  /** Answers the inline confirmation card on this message (store action). */
  onConfirmSelect?: (messageId: string, value: string) => void;
  /** Dismisses the inline confirmation card on this message (store action). */
  onConfirmDismiss?: (messageId: string) => void;
  /** Resolves a raw citation source (meeting ID or title) to a display label. */
  resolveSourceLabel: (source: string) => string;
  /** Opens a cited source's note. */
  onOpenSource?: (source: string) => void;
  /** Sends a backend-suggested follow-up question as the next user message. */
  onPickFollowUp?: (question: string) => void;
  /** Re-runs the preceding user prompt when regenerating a reply. */
  onRegenerate?: () => void;
}

function AssistantMessage({
  message,
  isStreaming,
  copied,
  onCopy,
  insertTarget,
  insertState = "idle",
  onInsertToNote,
  onAuthorizeWorkBuddy,
  onConfirmSelect,
  onConfirmDismiss,
  resolveSourceLabel,
  onOpenSource,
  onPickFollowUp,
  onRegenerate,
}: AssistantMessageProps) {
  const { t } = useTranslation();
  // Reply time shown at the right end of the action toolbar, aligned with the icons.
  const replyTime = useMemo(() => {
    const ts = message.completedAt || message.timestamp;
    if (!ts || !Number.isFinite(ts)) return "";
    return new Intl.DateTimeFormat(i18n.language, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ts));
  }, [message.completedAt, message.timestamp, i18n.language]);
  // The poll transport types the answer out itself; `revealedAt` only drives
  // the staggered entrance of attachments / support link after the text lands.
  const revealed = isFreshlyRevealed(message);
  const waitingForConfirm = !!message.confirm && message.confirm.resolvedChoice === undefined;
  const workSettled = !isStreaming || Boolean(message.content) || Boolean(message.error);
  const hasLiveWork = Boolean(
    isStreaming && (message.thinkingActive || (message.toolUses?.length && !workSettled)),
  );
  const showActivity = isStreaming && !hasLiveWork && !waitingForConfirm;

  // 转为待办 — offered on assistant answers carrying checkbox/bullet todo
  // items (see chat-todos.ts). Converted state is per-bubble; re-running a
  // turn produces a new bubble and a fresh action.
  const todoCandidates = useMemo(
    () => (isStreaming ? [] : extractChatTodoTitles(message.content ?? "")),
    [isStreaming, message.content],
  );
  const [todoConverted, setTodoConverted] = useState(false);
  const [todoConvertBusy, setTodoConvertBusy] = useState(false);
  const handleConvertTodos = useCallback(async () => {
    if (todoCandidates.length === 0 || todoConvertBusy || todoConverted) return;
    setTodoConvertBusy(true);
    try {
      const created = await createTodosFromSeeds(todoCandidates.map((title) => ({ title })));
      toast.success(t("todo.converted_toast", { n: created.length }));
      setTodoConverted(true);
    } catch (error) {
      console.error("[Chat] convert to todos failed:", error);
      toast.error(t("todo.convert_failed"));
    } finally {
      setTodoConvertBusy(false);
    }
  }, [todoCandidates, todoConvertBusy, todoConverted, t]);

  const hasFeedbackAction = !isStreaming && !!message.traceId && !message.error;
  const hasMessageActions = (!!message.content && !message.error) || hasFeedbackAction;

  // Per-message actions (copy, insert into note, feedback, convert to todos).
  const messageActions = (
    <div className="flex flex-wrap items-center gap-1">
      {message.content && !message.error && (
        <Button
          variant="ghost"
          size="sm"
          className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
          onClick={onCopy}
          title={copied ? t("chat.copied") : t("chat.copy")}
          aria-label={copied ? t("chat.copied") : t("chat.copy")}
        >
          {copied ? (
            <Check className="size-3.5 text-success" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </Button>
      )}

      {message.content && !message.error && insertTarget && onInsertToNote && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/70 rounded-lg transition-colors"
          disabled={insertState === "inserting"}
          onClick={onInsertToNote}
          title={
            insertState === "inserted" ? t("chat.inserted_to_note") : t("chat.insert_to_note")
          }
          aria-label={
            insertState === "inserted" ? t("chat.inserted_to_note") : t("chat.insert_to_note")
          }
        >
          {insertState === "inserting" ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span className="text-2xs">{t("workspace.saving")}</span>
            </>
          ) : insertState === "inserted" ? (
            <>
              <Check className="size-3.5 text-success" />
              <span className="text-success font-medium text-2xs">{t("chat.inserted_to_note")}</span>
            </>
          ) : (
            <>
              <NotePlus className="size-3.5" />
              <span className="text-2xs">{t("chat.insert_to_note")}</span>
            </>
          )}
        </Button>
      )}

      {!isStreaming && message.traceId && (
        <ChatMessageFeedback
          messageId={message.id}
          traceId={message.traceId}
          feedback={message.feedback}
          onRegenerate={onRegenerate}
        />
      )}

      {!isStreaming && todoCandidates.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 gap-1.5 text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
          disabled={todoConvertBusy}
          onClick={() => void handleConvertTodos()}
          title={todoConverted ? t("todo.converted_done") : t("chat.convert_to_todo")}
          aria-label={todoConverted ? t("todo.converted_done") : t("chat.convert_to_todo")}
        >
          {todoConvertBusy ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span className="text-2xs">{t("workspace.saving")}</span>
            </>
          ) : todoConverted ? (
            <>
              <Check className="size-3.5 text-success" />
              <span className="text-2xs">{t("todo.converted_done")}</span>
            </>
          ) : (
            <>
              <ListChecks className="size-3.5 text-primary" />
              <span className="text-2xs font-medium">
                {t("chat.convert_to_todo")}{todoCandidates.length > 0 ? ` (${todoCandidates.length})` : ""}
              </span>
            </>
          )}
        </Button>
      )}
    </div>
  );

  return (
    <>
      {message.workbuddyAuthRequired ? (
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-sm font-medium text-foreground">{t("chat.assistant_workbuddy")}</p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
            {message.workbuddyAuthReason || t("chat.workbuddy_not_authorized")}
          </p>
          {onAuthorizeWorkBuddy && (
            <Button
              size="sm"
              className="mt-2.5 h-7 px-3 text-xs"
              onClick={onAuthorizeWorkBuddy}
            >
              {t("chat.workbuddy_authorize")}
            </Button>
          )}
        </div>
      ) : (
        <>
          {(message.thinking?.trim() || message.thinkingActive || !!message.toolUses?.length) && (
            <div className="mb-2">
              <AssistantWorkTimeline
                thinking={message.thinking}
                thinkingActive={isStreaming && message.thinkingActive && !waitingForConfirm}
                thinkingStartedAt={message.thinkingStartedAt}
                thinkingDurationMs={message.thinkingDurationMs}
                tools={message.toolUses}
                settled={workSettled}
                startedAt={message.timestamp}
                completedAt={message.completedAt}
                stopped={message.stopped}
              />
            </div>
          )}

          {message.content || message.error ? (
            <ChatReplyBody
              message={message}
              isStreaming={isStreaming}
              className="relative py-0.5 text-[13.5px] leading-relaxed text-foreground chat-reply-content"
            />
          ) : message.attachments?.length || message.sources?.length || message.humanSupportLink?.url || message.connectionRequests?.length || message.workbuddyStopReason ? (
            // Attachment-only reply: the report-PDF turn empties the body
            // server-side and speaks through attachment cards, which render
            // below — keep the bubble body empty instead of spinning forever.
            null
          ) : showActivity ? (
            <ChatActivity status={message.status} startedAt={message.timestamp} className="text-13" />
          ) : null}

          {message.content && message.status && showActivity && (
            <ChatActivity status={message.status} startedAt={message.timestamp} className="mt-2.5 text-xs" />
          )}

          {!isStreaming && message.stopped && !message.toolUses?.length && (
            <TurnStatusRow
              active={false}
              startedAt={message.timestamp}
              completedAt={message.completedAt}
              stopped
            />
          )}

          {message.confirm && (
            <div className="mt-2.5 max-w-md">
              <ConfirmCard
                confirm={message.confirm}
                onSelect={(value) => onConfirmSelect?.(message.id, value)}
                onDismiss={() => onConfirmDismiss?.(message.id)}
              />
            </div>
          )}
        </>
      )}

      {message.workbuddyStopReason && message.workbuddyStopReason !== "end_turn" && (
        <p className="mt-2 text-xs text-muted-foreground">{t(`workbuddy.cloud_stop_${
          ["max_tokens", "max_turn_requests", "refusal", "cancelled"].includes(message.workbuddyStopReason)
            ? message.workbuddyStopReason : "unknown"
        }`)}</p>
      )}

      <div
        className={revealed ? "animate-in fade-in duration-300 delay-[350ms] fill-mode-backwards" : undefined}
      >
        <ChatAttachments attachments={message.attachments} />
        {!!message.connectionRequests?.length && <ChatConnectionCards requests={message.connectionRequests} messageId={message.id} />}
      </div>

      <ChatHumanSupportCard link={message.humanSupportLink} revealed={revealed} />

      {/* Turn Action Toolbar: Copy, Insert to note, Feedback, Convert to todo, Sources, time */}
      {hasMessageActions || message.sources?.length || replyTime ? (
        <div className="mt-2.5 flex w-full flex-wrap items-center gap-2">
          {hasMessageActions && messageActions}
          {!!message.sources?.length && (
            <ChatSources
              sources={message.sources}
              resolveLabel={resolveSourceLabel}
              content={message.content}
              onOpen={onOpenSource}
            />
          )}
          {replyTime && (
            <time
              className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground/70"
              dateTime={new Date(message.completedAt || message.timestamp).toISOString()}
            >
              {replyTime}
            </time>
          )}
        </div>
      ) : null}

      {!!message.followUps?.length && onPickFollowUp && (
        <FollowUpChips
          suggestions={message.followUps}
          onPick={onPickFollowUp}
          className="mt-2.5"
        />
      )}
    </>
  );
}

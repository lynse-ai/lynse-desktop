"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, ThumbsDown, ThumbsUp } from "../icons";
import { Button } from "@lynse/ui/components/ui/button";
import { Textarea } from "@lynse/ui/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@lynse/ui/components/ui/popover";
import { toast } from "sonner";
import { useTranslation } from "@lynse/core/i18n/react";
import { deleteChatScore, submitChatScore } from "@lynse/core/api";
import { useChatStore } from "../workspace/hooks/use-chat-store";
import type { ChatMessageFeedback } from "../workspace/types";

const NEGATIVE_FEEDBACK_TAG_KEYS = [
  "chat.feedback_tag_inaccurate",
  "chat.feedback_tag_off_topic",
  "chat.feedback_tag_verbose",
  "chat.feedback_tag_other",
] as const;

const FEEDBACK_COMMENT_MAX_LENGTH = 500;

interface ChatMessageFeedbackProps {
  messageId: string;
  /** Only turns with a trace can carry a Langfuse score. */
  traceId?: string;
  feedback?: ChatMessageFeedback;
  compact?: boolean;
  /** Optional quick action inside the dislike panel to re-run the prompt. */
  onRegenerate?: () => void;
}

type PendingAction = "like" | "dislike-init" | "dislike-submit" | "clear" | null;

/**
 * Thumbs up/down for one assistant reply. The rating is written as a
 * `user-feedback` BOOLEAN score on the turn's Langfuse trace; clicking dislike
 * immediately records `0` and opens a panel for quick tags + optional details.
 */
export function ChatMessageFeedback({
  messageId,
  traceId,
  feedback,
  compact = false,
  onRegenerate,
}: ChatMessageFeedbackProps) {
  const { t } = useTranslation();
  const setMessageFeedback = useChatStore((s) => s.setMessageFeedback);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const latestScoreIdRef = useRef<string | undefined>(feedback?.scoreId);

  useEffect(() => {
    latestScoreIdRef.current = feedback?.scoreId;
  }, [feedback?.scoreId]);

  if (!traceId) return null;

  const busy = pendingAction !== null;
  const liked = feedback?.value === 1;
  const disliked = feedback?.value === 0;
  const iconClass = compact ? "size-3" : "size-3.5";
  const baseTriggerClass = compact
    ? "inline-flex size-5 items-center justify-center rounded transition-colors disabled:opacity-50"
    : "inline-flex size-7 items-center justify-center rounded-lg transition-colors disabled:opacity-50";
  const idleToneClass = compact
    ? "text-muted-foreground/60 hover:text-foreground hover:bg-muted"
    : "text-muted-foreground hover:text-foreground hover:bg-muted/70";
  const activeToneClass = "text-primary bg-primary/10 hover:text-primary hover:bg-primary/15";

  const rate = async (
    value: 1 | 0,
    options: {
      tags?: string[];
      text?: string;
      keepOpen?: boolean;
      showSuccessToast?: boolean;
      action?: Exclude<PendingAction, null>;
    } = {},
  ) => {
    if (busy) return;
    const action = options.action ?? (value === 1 ? "like" : "dislike-submit");
    setPendingAction(action);

    const cleanTags = value === 0 && options.tags?.length ? options.tags : undefined;
    const trimmed = value === 0 ? options.text?.trim() || undefined : undefined;

    try {
      const result = await submitChatScore({
        traceId,
        value,
        ...(cleanTags ? { tags: cleanTags } : {}),
        comment: trimmed,
        scoreId: latestScoreIdRef.current ?? feedback?.scoreId,
        messageId,
      });
      latestScoreIdRef.current = result.scoreId;
      setMessageFeedback(messageId, {
        value,
        scoreId: result.scoreId,
        ...(cleanTags ? { tags: cleanTags } : {}),
        comment: trimmed,
      });
      if (!options.keepOpen) {
        setCommentOpen(false);
      }
      if (options.showSuccessToast) {
        toast.success(t("chat.feedback_submitted"));
      }
    } catch (error) {
      console.error("[Chat] feedback score failed:", error);
      toast.error(t("chat.feedback_failed"));
    } finally {
      setPendingAction(null);
    }
  };

  const clear = async () => {
    if (busy) return;
    const targetScoreId = latestScoreIdRef.current ?? feedback?.scoreId;
    if (!targetScoreId) {
      setMessageFeedback(messageId, undefined);
      return;
    }
    setPendingAction("clear");
    try {
      await deleteChatScore(targetScoreId);
      latestScoreIdRef.current = undefined;
      setMessageFeedback(messageId, undefined);
    } catch (error) {
      console.error("[Chat] feedback score removal failed:", error);
      toast.error(t("chat.feedback_failed"));
    } finally {
      setPendingAction(null);
    }
  };

  const toggleTag = (label: string) => {
    setSelectedTags((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  };

  const handleOpenChange = (open: boolean) => {
    if (open) {
      if (busy) return;
      if (disliked && !commentOpen) {
        void clear();
        return;
      }
      setSelectedTags(feedback?.tags ?? []);
      setComment(feedback?.comment ?? "");
      setCommentOpen(true);
      if (!disliked) {
        void rate(0, { keepOpen: true, action: "dislike-init" });
      }
      return;
    }

    if (pendingAction === "dislike-submit") return;
    setCommentOpen(false);
  };

  const dislikeActive = disliked || commentOpen;

  return (
    <div className="inline-flex items-center gap-0.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setCommentOpen(false);
          if (liked) {
            void clear();
          } else {
            void rate(1);
          }
        }}
        className={`${baseTriggerClass} ${liked ? activeToneClass : idleToneClass}`}
        title={liked ? t("chat.feedback_remove") : t("chat.feedback_like")}
        aria-label={liked ? t("chat.feedback_remove") : t("chat.feedback_like")}
        aria-pressed={liked}
      >
        {pendingAction === "like" ? (
          <Loader2 className={`${iconClass} animate-spin`} />
        ) : (
          <ThumbsUp className={`${iconClass} ${liked ? "fill-current" : ""}`} />
        )}
      </button>

      <Popover open={commentOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          disabled={busy}
          className={`${baseTriggerClass} ${dislikeActive ? activeToneClass : idleToneClass}`}
          title={disliked ? t("chat.feedback_remove") : t("chat.feedback_dislike")}
          aria-label={disliked ? t("chat.feedback_remove") : t("chat.feedback_dislike")}
          aria-pressed={disliked}
        >
          {pendingAction === "dislike-init" || pendingAction === "clear" ? (
            <Loader2 className={`${iconClass} animate-spin`} />
          ) : (
            <ThumbsDown className={`${iconClass} ${disliked ? "fill-current" : ""}`} />
          )}
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={6}
          className="w-[340px] rounded-xl border-border/70 p-3 shadow-lg"
        >
          <p className="mb-2 text-xs font-medium text-foreground">
            {t("chat.feedback_comment_title")}
          </p>

          <div className="mb-2.5 flex flex-wrap gap-1.5" role="group" aria-label={t("chat.feedback_comment_title")}>
            {NEGATIVE_FEEDBACK_TAG_KEYS.map((tagKey) => {
              const label = t(tagKey);
              const selected = selectedTags.includes(label);
              return (
                <button
                  key={tagKey}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTag(label)}
                  className={`rounded-md border px-2 py-1 text-2xs font-medium transition-colors ${
                    selected
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border/70 bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <Textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={t("chat.feedback_comment_placeholder")}
            rows={3}
            maxLength={FEEDBACK_COMMENT_MAX_LENGTH}
            className="resize-none text-xs"
          />
          <div className="mt-1 flex justify-end text-3xs text-muted-foreground/70">
            {comment.length}/{FEEDBACK_COMMENT_MAX_LENGTH}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            {onRegenerate ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                disabled={busy}
                onClick={() => {
                  setCommentOpen(false);
                  onRegenerate();
                }}
              >
                <RefreshCw className="size-3" />
                {t("chat.feedback_regenerate")}
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={pendingAction === "dislike-submit"}
                onClick={() => setCommentOpen(false)}
              >
                {t("chat.feedback_cancel")}
              </Button>
              <Button
                size="sm"
                className="h-7 gap-1 px-3 text-xs"
                disabled={busy}
                onClick={() =>
                  void rate(0, {
                    tags: selectedTags,
                    text: comment,
                    keepOpen: false,
                    showSuccessToast: true,
                    action: "dislike-submit",
                  })
                }
              >
                {pendingAction === "dislike-submit" ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
                {t("chat.feedback_submit")}
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

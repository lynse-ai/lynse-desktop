"use client";

import { useState } from "react";
import { Loader2, ThumbsDown, ThumbsUp } from "../icons";
import { Button } from "@lynse/ui/components/ui/button";
import { Textarea } from "@lynse/ui/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@lynse/ui/components/ui/popover";
import { toast } from "sonner";
import { useTranslation } from "@lynse/core/i18n/react";
import { deleteChatScore, submitChatScore } from "@lynse/core/api";
import { useChatStore } from "../workspace/hooks/use-chat-store";
import type { ChatMessageFeedback } from "../workspace/types";

interface ChatMessageFeedbackProps {
  messageId: string;
  /** Only turns with a trace can carry a Langfuse score. */
  traceId?: string;
  feedback?: ChatMessageFeedback;
  compact?: boolean;
}

/**
 * Thumbs up/down for one assistant reply. The rating is written as a
 * `user_feedback` score on the turn's Langfuse trace; clicking the active
 * button again removes it, and switching side replaces the previous score
 * instead of stacking duplicate scores on the same trace.
 */
export function ChatMessageFeedback({
  messageId,
  traceId,
  feedback,
  compact = false,
}: ChatMessageFeedbackProps) {
  const { t } = useTranslation();
  const setMessageFeedback = useChatStore((s) => s.setMessageFeedback);
  const [pendingAction, setPendingAction] = useState<"like" | "dislike" | null>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [comment, setComment] = useState("");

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

  const rate = async (value: 1 | 0, text?: string) => {
    if (busy) return;
    setPendingAction(value === 1 ? "like" : "dislike");
    const trimmed = text?.trim() || undefined;
    try {
      const result = await submitChatScore({
        traceId,
        value,
        comment: trimmed,
        scoreId: feedback?.scoreId,
        messageId,
      });
      setMessageFeedback(messageId, {
        value,
        scoreId: result.scoreId,
        comment: trimmed,
      });
      setCommentOpen(false);
    } catch (error) {
      console.error("[Chat] feedback score failed:", error);
      toast.error(t("chat.feedback_failed"));
    } finally {
      setPendingAction(null);
    }
  };

  const clear = async (action: "like" | "dislike") => {
    if (busy) return;
    if (!feedback?.scoreId) {
      setMessageFeedback(messageId, undefined);
      return;
    }
    setPendingAction(action);
    try {
      await deleteChatScore(feedback.scoreId);
      setMessageFeedback(messageId, undefined);
    } catch (error) {
      console.error("[Chat] feedback score removal failed:", error);
      toast.error(t("chat.feedback_failed"));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="inline-flex items-center gap-0.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => (liked ? void clear("like") : void rate(1))}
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

      {disliked ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void clear("dislike")}
          className={`${baseTriggerClass} ${activeToneClass}`}
          title={t("chat.feedback_remove")}
          aria-label={t("chat.feedback_remove")}
          aria-pressed
        >
          {pendingAction === "dislike" ? (
            <Loader2 className={`${iconClass} animate-spin`} />
          ) : (
            <ThumbsDown className={`${iconClass} fill-current`} />
          )}
        </button>
      ) : (
        <Popover
          open={commentOpen}
          onOpenChange={(open) => {
            if (busy) return;
            setComment(open ? (feedback?.comment ?? "") : "");
            setCommentOpen(open);
          }}
        >
          <PopoverTrigger
            disabled={busy}
            className={`${baseTriggerClass} ${idleToneClass}`}
            title={t("chat.feedback_dislike")}
            aria-label={t("chat.feedback_dislike")}
            aria-pressed={false}
          >
            <ThumbsDown className={iconClass} />
          </PopoverTrigger>
          <PopoverContent
            side="bottom"
            align="start"
            sideOffset={6}
            className="w-[300px] rounded-xl border-border/70 p-3 shadow-lg"
          >
            <p className="mb-2 text-xs font-medium text-foreground">{t("chat.feedback_comment_title")}</p>
            <Textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder={t("chat.feedback_comment_placeholder")}
              rows={3}
              maxLength={500}
              className="resize-none text-xs"
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={busy}
                onClick={() => setCommentOpen(false)}
              >
                {t("chat.feedback_cancel")}
              </Button>
              <Button
                size="sm"
                className="h-7 px-3 text-xs"
                disabled={busy}
                onClick={() => void rate(0, comment)}
              >
                {pendingAction === "dislike" ? <Loader2 className="size-3.5 animate-spin" /> : null}
                {t("chat.feedback_submit")}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

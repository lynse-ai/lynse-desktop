"use client";

import { useTranslation } from "@lynse/core/i18n/react";
import { ActivityIndicator, ActivityLabel } from "@lynse/ui/components/ui/activity-indicator";
import { cn } from "@lynse/ui/lib/utils";
import { WaitingText } from "../workspace/hooks/waiting-text";

/**
 * Quiet borderless waiting presentation (ZCode ChatLoading / T3 WorkingTimelineRow)
 * shared by the chat page and the meeting side panel.
 */
export function ChatActivity({
  status,
  startedAt,
  className,
}: {
  status?: string;
  startedAt?: number;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center gap-2 py-0.5 text-xs text-muted-foreground animate-in fade-in duration-150",
        className,
      )}
    >
      <ActivityIndicator className="size-3.5 shrink-0 text-primary" />
      {status ? (
        <WaitingText status={status} startedAt={startedAt} />
      ) : (
        <span role="status">
          <ActivityLabel text={t("chat.thinking_active")} className="chat-live-shimmer font-normal text-foreground/85" />
        </span>
      )}
    </span>
  );
}

"use client";

import { useRef, useLayoutEffect, useState, useMemo } from "react";
import { X, Send, FileText, Plus, Square, Clock, Image as ImageIcon, Copy, Check } from "../../icons";
import { Button } from "@lynse/ui/components/ui/button";
import { Input } from "@lynse/ui/components/ui/input";
import { useAutoScroll } from "@lynse/ui/hooks/use-auto-scroll";
import { ChatReplyBody } from "../../chat/chat-reply-body";
import { ChatHumanSupportCard } from "../../chat/chat-human-support-card";
import { AssistantAvatar } from "../../assistant";
import { useTranslation } from "@lynse/core/i18n/react";

import { getWorkspaceState, useWorkspaceStore } from "../store";
import { useChat } from "../hooks/use-chat";
import { useChatStore } from "../hooks/use-chat-store";
import { ChatActivity } from "../../chat/chat-activity";
import { useFiles } from "../hooks/use-files";
import { ConfirmCard } from "../confirm-card";
import { isFreshlyRevealed } from "../chat-reveal";
import { stripSkillMarker } from "../chat-skill-ref";
import { ChatAttachments } from "../../chat/chat-attachments";
import { ChatImagePicker, ChatImageTray, UserImagePreviews, imageAttachments, attachmentInput, imageCopy, useChatImages } from "../../chat/chat-images";
import { ChatConnectionCards } from "../../chat/chat-connection-cards";
import { ChatHistorySidebar } from "../../chat/chat-history-sidebar";
import { AssistantWorkTimeline, TurnStatusRow } from "../../chat/chat-reasoning";
import { FollowUpChips } from "../../chat/chat-follow-ups";
import { ChatSources } from "../../chat/chat-sources";
import { ChatMessageFeedback } from "../../chat/chat-message-feedback";
import "../../chat/chat-layout.css";

export function ChatPanel() {
  const selectedItemId = useWorkspaceStore((s) => s.selectedItemId);
  const selectedItemTitle = useWorkspaceStore((s) => s.selectedItemTitle);
  const toggleChatPanel = useWorkspaceStore((s) => s.toggleChatPanel);
  const selectItem = useWorkspaceStore((s) => s.selectItem);
  const {
    messages,
    ready: chatReady,
    isLoading,
    activeConversationId,
    workingConversationIds,
    sendMessage,
    clearMessages,
    selectConversation,
    stopStreaming,
    answerConfirm,
    dismissConfirm,
    setActiveAssistant,
  } = useChat();
  // The panel is the lynclaw surface: it stays on the cloud channel even
  // while the chat page (the only switcher) is parked on WorkBuddy.
  const workbuddyDetached = useChatStore((s) => s.activeAssistant === "workbuddy");
  const openFileChat = useChatStore((s) => s.openFileChat);
  // Zustand v5 compares selector output with Object.is on every snapshot
  // check: a selector that allocates (filter/sort) never stabilizes and React
  // re-renders forever. Subscribe to the raw slice, derive outside the hook.
  const conversations = useChatStore((s) => s.conversations);
  const cloudConversations = useMemo(
    () => selectedItemId
      ? conversations.filter((c) => c.provider !== "workbuddy" && c.contextFileId === selectedItemId)
      : [],
    [conversations, selectedItemId],
  );
  const viewActiveId = cloudConversations.some((c) => c.id === activeConversationId) ? activeConversationId : null;
  const viewMessages = useMemo(() => viewActiveId ? messages : [], [viewActiveId, messages]);
  const viewLoading = !!viewActiveId && isLoading;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const images = useChatImages(`panel:${selectedItemId}:${viewActiveId ?? "new"}`);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const { data: files } = useFiles({ pageSize: 200 });

  const handleCopyMessage = (id: string, text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  useLayoutEffect(() => {
    setInput("");
    setHistoryOpen(false);
  }, [selectedItemId]);

  useLayoutEffect(() => {
    if (chatReady) openFileChat(selectedItemId);
  }, [chatReady, selectedItemId, openFileChat]);

  const selectedFileName = useMemo(() => {
    if (!selectedItemId) return null;
    const listedTitle = files?.find((f) => f.id === selectedItemId)?.title ?? null;
    return listedTitle || selectedItemTitle;
  }, [selectedItemId, files, selectedItemTitle]);

  useAutoScroll(scrollRef, { resetKey: viewActiveId });

  const handleSend = () => {
    if (!chatReady || !selectedItemId || (!input.trim() && !images.drafts.length) || images.reading || viewLoading) return;
    if (getWorkspaceState().selectedItemId !== selectedItemId) return;
    // A selected meeting scopes the assistant to that meeting. The send is
    // pinned to the cloud channel even while the page is on WorkBuddy.
    sendMessage(input.trim() || imageCopy().prompt, selectedItemId, true, images.drafts.length ? imageAttachments(images.drafts) : undefined, {
      assistant: "lynse",
      contextFileId: selectedItemId,
      ...(images.drafts.length ? attachmentInput(images.drafts) : {}),
    });
    images.clear();
    setInput("");
  };

  // Citation strip: resolve ids/titles against the loaded file list; a click
  // selects the cited note in the workspace when it resolves, no-op otherwise.
  const resolveSourceLabel = (source: string): string =>
    files?.find((f) => f.id === source)?.title ?? source;

  const handleOpenSource = (source: string) => {
    const match = files?.find((f) => f.id === source || f.title === source);
    if (match) selectItem(match.id, "file", match.title);
  };

  // Backend-suggested follow-up: sent as the next user turn, same channel and
  // file scoping as the composer.
  const sendFollowUp = (question: string) => {
    if (!chatReady || !selectedItemId || viewLoading) return;
    if (getWorkspaceState().selectedItemId !== selectedItemId) return;
    sendMessage(question, selectedItemId, true, undefined, {
      assistant: "lynse",
      contextFileId: selectedItemId,
    });
  };

  return (
    <aside className="relative flex h-full flex-col overflow-hidden bg-background">
      {/* Header */}
      <div className="flex shrink-0 flex-col border-b border-border" style={{ padding: "8px 12px", gap: 6 }}>
        <div className="flex items-center gap-2">
          <AssistantAvatar size={28} />
          <div className="flex flex-1 flex-col overflow-hidden">
            <span className="text-xs font-semibold text-muted-foreground">{t("chat.assistant_lynse")}</span>
            <span className="truncate text-2xs text-muted-foreground/60">{t("chat.ready")}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className={`size-6 p-0 ${historyOpen ? "bg-card text-foreground" : ""}`}
            onClick={() => setHistoryOpen((open) => !open)}
            title={t("chat.history")}
          >
            <Clock className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-6 p-0"
            onClick={() => {
              if (workbuddyDetached) setActiveAssistant("lynse");
              clearMessages({ assistant: "lynse" });
            }}
            title={t("chat.new_chat")}
          >
            <Plus className="size-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="size-6 p-0" onClick={toggleChatPanel} title={t("chat.close")}>
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      {historyOpen && (
        <aside className="absolute inset-y-0 left-0 z-20 flex w-56 flex-col border-r border-border/60 bg-background">
          <ChatHistorySidebar
            conversations={cloudConversations}
            activeConversationId={viewActiveId}
            workingConversationIds={workingConversationIds}
            onSelect={(id) => {
              if (getWorkspaceState().selectedItemId !== selectedItemId) return;
              if (workbuddyDetached) setActiveAssistant("lynse");
              selectConversation(id);
              setHistoryOpen(false);
            }}
            onClose={() => setHistoryOpen(false)}
          />
        </aside>
      )}

      {/* Context bar */}
      {selectedItemId && (
        <div className="text-2xs flex shrink-0 items-center border-b border-border text-muted-foreground" style={{ padding: "6px 12px", gap: 6 }}>
          <FileText className="size-3 shrink-0" />
          <span className="truncate font-medium">{selectedFileName || selectedItemId}</span>
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
        style={{ padding: 12 }}
      >
        {viewMessages.length === 0 && !viewLoading && (
            <div className="flex flex-col items-center justify-center pt-10 text-center text-muted-foreground">
            <AssistantAvatar size={72} className="mb-2 opacity-90" />
            <p className="text-xs">{t("chat.empty_prompt")}</p>
            <p className="mt-1 text-2xs opacity-60">{t(selectedItemId ? "chat.empty_hint" : "workspace.select_file_hint")}</p>
          </div>
        )}
        <div className="space-y-3">
          {viewMessages.map((msg) => {
            // The transport types the answer out itself; `revealedAt` only
            // staggers attachments / support link in after the text lands.
            const revealed = msg.role === "assistant" && isFreshlyRevealed(msg);
            const waitingForConfirm = !!msg.confirm && msg.confirm.resolvedChoice === undefined;
            const messageIsStreaming = viewLoading && msg.id === viewMessages.at(-1)?.id;
            const workSettled = !messageIsStreaming || Boolean(msg.content) || Boolean(msg.error);
            const hasLiveWork = Boolean(
              messageIsStreaming && (msg.thinkingActive || (msg.toolUses?.length && !workSettled)),
            );
            const showActivity = messageIsStreaming && !hasLiveWork && !waitingForConfirm;
            return (
            <div key={msg.id} className={msg.role === "user" ? "flex justify-end" : ""}>
              <div
                className={
                  msg.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-xs leading-relaxed text-primary-foreground shadow-2xs"
                    : "w-full py-0.5 text-xs leading-relaxed text-foreground"
                }
              >
                {msg.role === "user" ? (
                  <>
                    <UserImagePreviews attachments={msg.attachments} />
                    {(msg.attachments?.length ?? 0) > 0 && (
                      <div className="mb-1.5 flex flex-wrap justify-end gap-1">
                        {msg.attachments!.map((attachment, index) => (
                          <span
                            key={attachment.id ?? `${attachment.name}-${index}`}
                            className="flex max-w-40 items-center gap-1 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-1.5 py-0.5 text-3xs text-primary-foreground"
                            title={attachment.name}
                          >
                            {attachment.type === "image" ? (
                              <ImageIcon className="size-3 shrink-0" />
                            ) : (
                              <FileText className="size-3 shrink-0" />
                            )}
                            <span className="min-w-0 truncate">{attachment.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {msg.content ? (
                      <div className="whitespace-pre-wrap break-words">{stripSkillMarker(msg.content)}</div>
                    ) : (
                      <span className="text-muted-foreground">{msg.status || "…"}</span>
                    )}
                  </>
                ) : (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <AssistantAvatar size={20} />
                        <span className="text-2xs font-semibold text-foreground/90">{t("chat.assistant_lynse")}</span>
                        <span className="rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.2 text-3xs font-medium text-primary">
                          {t("chat.assistant_badge")}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {!messageIsStreaming && msg.traceId && !msg.error && (
                          <ChatMessageFeedback
                            messageId={msg.id}
                            traceId={msg.traceId}
                            feedback={msg.feedback}
                            compact
                          />
                        )}
                        {msg.content && !msg.error && (
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex size-5 items-center justify-center rounded text-muted-foreground/60 hover:bg-muted hover:text-foreground transition-colors"
                            title={copiedMessageId === msg.id ? t("chat.copied") : t("chat.copy")}
                            aria-label={copiedMessageId === msg.id ? t("chat.copied") : t("chat.copy")}
                          >
                            {copiedMessageId === msg.id ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                          </button>
                        )}
                      </div>
                    </div>
                    {(msg.thinking?.trim() || msg.thinkingActive || !!msg.toolUses?.length) && (
                      <div className="mb-1.5">
                        <AssistantWorkTimeline
                          thinking={msg.thinking}
                          thinkingActive={messageIsStreaming && msg.thinkingActive && !waitingForConfirm}
                          thinkingStartedAt={msg.thinkingStartedAt}
                          thinkingDurationMs={msg.thinkingDurationMs}
                          tools={msg.toolUses}
                          settled={workSettled}
                          startedAt={msg.timestamp}
                          completedAt={msg.completedAt}
                          stopped={msg.stopped}
                        />
                      </div>
                    )}
                    {msg.content || msg.error ? (
                      <ChatReplyBody message={msg} isStreaming={messageIsStreaming} className="chat-reply-content" />
                    ) : msg.attachments?.length || msg.sources?.length || msg.humanSupportLink?.url || msg.connectionRequests?.length ? (
                      null
                    ) : showActivity ? (
                      <ChatActivity status={msg.status} startedAt={msg.timestamp} />
                    ) : null}
                    {msg.content && msg.status && showActivity && (
                      <ChatActivity status={msg.status} startedAt={msg.timestamp} className="mt-2 text-3xs" />
                    )}
                    {!messageIsStreaming && msg.stopped && !msg.toolUses?.length && (
                      <TurnStatusRow
                        active={false}
                        startedAt={msg.timestamp}
                        completedAt={msg.completedAt}
                        stopped
                      />
                    )}
                    <ChatHumanSupportCard link={msg.humanSupportLink} revealed={revealed} compact />
                    {msg.confirm && (
                      <div className="mt-2">
                        <ConfirmCard
                          confirm={msg.confirm}
                          onSelect={(value) => answerConfirm(msg.id, value, getWorkspaceState().selectedItemId)}
                          onDismiss={() => {
                            if (getWorkspaceState().selectedItemId === selectedItemId) dismissConfirm(msg.id);
                          }}
                        />
                      </div>
                    )}
                    <div
                      className={
                        revealed ? "animate-in fade-in duration-300 delay-[350ms] fill-mode-backwards" : undefined
                      }
                    >
                      <ChatAttachments attachments={msg.attachments} compact />
                      {!!msg.connectionRequests?.length && <ChatConnectionCards requests={msg.connectionRequests} messageId={msg.id} />}
                    </div>
                  </>
                )}
              </div>
              {msg.role === "assistant" && (
                <>
                  {!!msg.sources?.length && (
                    <div className="mt-1.5">
                      <ChatSources
                        sources={msg.sources}
                        resolveLabel={resolveSourceLabel}
                        content={msg.content}
                        onOpen={handleOpenSource}
                      />
                    </div>
                  )}
                  {!!msg.followUps?.length && (
                    <FollowUpChips
                      suggestions={msg.followUps}
                      onPick={sendFollowUp}
                      className="mt-1.5"
                    />
                  )}
                </>
              )}
            </div>
            );
          })}
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 px-3 pb-3 pt-2">
        <div className="chat-composer flex flex-col rounded-[22px] border">
          <ChatImageTray images={images} />
          <div className="flex w-full items-center gap-1.5 px-1.5 py-1.5">
            <ChatImagePicker
              key={images.scope}
              onFiles={(files) => {
                void images.add(files);
              }}
              disabled={!selectedItemId || images.reading}
              className="size-7.5 rounded-full border-0 bg-transparent text-foreground/75 shadow-none hover:bg-muted/80 hover:text-foreground dark:hover:bg-white/[0.08]"
            />
            <div className="min-w-0 flex-1">
              <Input
                value={input}
                onPaste={images.onPaste}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                placeholder={t("workspace.chat_placeholder")}
                disabled={!chatReady || !selectedItemId}
                className="h-7.5 border-0 bg-transparent px-1 text-xs shadow-none placeholder:text-muted-foreground/55 focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
              />
            </div>
            {viewLoading ? (
              <Button
                size="icon"
                variant="outline"
                className="size-7.5 shrink-0 rounded-full border-primary/25 bg-primary/10 text-primary shadow-none transition-[color,background-color,transform] duration-150 hover:bg-primary/15 active:scale-[0.96]"
                onClick={stopStreaming}
                title={t("chat.stop")}
              >
                <Square className="size-3 fill-current" />
              </Button>
            ) : (
              <Button
                size="icon"
                className="size-7.5 shrink-0 rounded-full bg-primary text-primary-foreground shadow-sm transition-[color,background-color,opacity,transform] duration-150 hover:bg-primary/90 active:scale-[0.96] disabled:bg-primary/15 disabled:text-primary/45 disabled:opacity-100 disabled:shadow-none dark:disabled:bg-primary/20 dark:disabled:text-primary/45"
                onClick={handleSend}
                disabled={!selectedItemId || (!input.trim() && !images.drafts.length) || images.reading}
              >
                <Send className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

    </aside>
  );
}

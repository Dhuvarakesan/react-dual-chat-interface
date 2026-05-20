import { useEffect, useRef, useState } from "react";
import { Bot, ChevronUp, LoaderCircle, MessageSquare, MoreHorizontal, Pencil, Trash2, User } from "lucide-react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatStore } from "@/store/chatStore";


export const ChatMessageList = () => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const messagesByConversation = useChatStore((state) => state.messagesByConversation);
  const isStreaming = useChatStore((state) => state.isStreaming);
  const isLoadingMessages = useChatStore((state) => state.isLoadingMessages);
  const hasMoreMessagesByConversation = useChatStore((state) => state.hasMoreMessagesByConversation);
  const loadMessages = useChatStore((state) => state.loadMessages);
  const editMessage = useChatStore((state) => state.editMessage);
  const removeMessage = useChatStore((state) => state.removeMessage);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = activeConversationId ? (messagesByConversation[activeConversationId] ?? []) : [];
  const hasMoreMessages = activeConversationId ? (hasMoreMessagesByConversation[activeConversationId] ?? false) : false;
  const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, isStreaming]);

  // Empty state
  if (messages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center">
        {isLoadingMessages ? (
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <LoaderCircle size={32} className="animate-spin" />
            <p className="text-sm">Loading conversation...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 px-4">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <MessageSquare size={32} />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium text-slate-600">Start a conversation</p>
              <p className="text-sm text-slate-400">Send a message to begin chatting with the AI agent</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col overflow-y-auto overscroll-contain scroll-smooth scrollbar-thin scrollbar-track-transparent scrollbar-thumb-slate-300 hover:scrollbar-thumb-slate-400"
    >
      {/* Load more button */}
      {activeConversationId && hasMoreMessages && (
        <div className="shrink-0 py-3">
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-500 transition hover:border-slate-300 hover:text-slate-700 disabled:opacity-50"
                  type="button"
                  disabled={isLoadingMessages}
                  onClick={() => void loadMessages(activeConversationId)}
                >
                  {isLoadingMessages ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <>
                      <ChevronUp size={16} />
                      <span className="hidden sm:inline">Load older messages</span>
                    </>
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>{isLoadingMessages ? "Loading..." : "Load older messages"}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-4 py-2">
        {messages.map((message) => {
          const isAssistant = message.role === "assistant";
          const isEditing = editingId === message.id;

          return (
            <article
              key={message.id}
              className={`group flex gap-3 ${isAssistant ? "justify-start" : "justify-end"}`}
            >
              {/* Assistant avatar */}
              {isAssistant && (
                <div className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white sm:h-9 sm:w-9">
                  <Bot size={16} className="sm:h-[18px] sm:w-[18px]" />
                </div>
              )}

              {/* Message bubble */}
              <div className="flex flex-col gap-1">
                <div
                  className={`relative rounded-2xl px-4 py-3 ${
                    isAssistant
                      ? "bg-white text-slate-800 shadow-sm ring-1 ring-slate-200"
                      : "bg-violet-600 text-white shadow-sm"
                  }`}
                  style={{ maxWidth: "min(85%, 520px)" }}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        className="min-h-[80px] w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none ring-violet-500/50 focus:border-violet-500 focus:ring-2"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button
                          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-500"
                          type="button"
                          onClick={() => {
                            void editMessage(message.id, draft.trim());
                            setEditingId(null);
                          }}
                        >
                          Save changes
                        </button>
                        <button
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50"
                          type="button"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>

                      {/* Agent badge */}
                      {message.agent_name && (
                        <p className="mt-2 text-[10px] uppercase tracking-wider text-slate-400">
                          {message.agent_name} agent
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* User message actions - shown below bubble */}
                {!isAssistant && !isEditing && (
                  <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <TooltipProvider delayDuration={200}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-violet-600"
                            type="button"
                            onClick={() => {
                              setEditingId(message.id);
                              setDraft(message.content);
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Edit message</TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
                            type="button"
                            onClick={() => void removeMessage(message.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Delete message</TooltipContent>
                      </Tooltip>

                      {/* Mobile dropdown menu */}
                      <div className="sm:hidden">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                              type="button"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditingId(message.id);
                                setDraft(message.content);
                              }}
                            >
                              <Pencil size={14} className="mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-rose-600 focus:text-rose-600"
                              onClick={() => void removeMessage(message.id)}
                            >
                              <Trash2 size={14} className="mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TooltipProvider>
                  </div>
                )}
              </div>

              {/* User avatar */}
              {!isAssistant && (
                <div className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600 sm:h-9 sm:w-9">
                  <User size={16} className="sm:h-[18px] sm:w-[18px]" />
                </div>
              )}
            </article>
          );
        })}

        {/* Streaming indicator */}
        {isStreaming && (
          <div className="flex items-start gap-3">
            <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white sm:h-9 sm:w-9">
              <Bot size={16} className="sm:h-[18px] sm:w-[18px]" />
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-violet-50 px-4 py-3 text-sm text-violet-900 shadow-sm ring-1 ring-violet-100">
              <LoaderCircle size={16} className="animate-spin text-violet-600" />
              <div className="min-w-0">
                <p className="font-medium">Generating response</p>
                {latestUserMessage && (
                  <p className="mt-0.5 truncate text-xs text-violet-600">
                    {latestUserMessage.content.slice(0, 60)}{latestUserMessage.content.length > 60 ? "..." : ""}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Scroll anchor */}
      <div ref={bottomRef} className="h-1 shrink-0" />
    </div>
  );
};

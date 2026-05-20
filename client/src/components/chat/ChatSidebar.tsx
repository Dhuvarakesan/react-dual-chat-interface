import { useState } from "react";
import { LoaderCircle, MessageSquarePlus, Pencil, Radio, Rows3, Trash2, X } from "lucide-react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useChatStore } from "@/store/chatStore";


interface ChatSidebarProps {
  onClose?: () => void;
}


export const ChatSidebar = ({ onClose }: ChatSidebarProps) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const conversations = useChatStore((state) => state.conversations);
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const isConnected = useChatStore((state) => state.isConnected);
  const isLoadingConversations = useChatStore((state) => state.isLoadingConversations);
  const hasMoreConversations = useChatStore((state) => state.hasMoreConversations);
  const createDraftConversation = useChatStore((state) => state.createDraftConversation);
  const setActiveConversation = useChatStore((state) => state.setActiveConversation);
  const loadConversations = useChatStore((state) => state.loadConversations);
  const renameConversation = useChatStore((state) => state.renameConversation);
  const removeConversation = useChatStore((state) => state.removeConversation);

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversation(conversationId);
    onClose?.();
  };

  const handleCreateNew = () => {
    createDraftConversation();
    onClose?.();
  };

  return (
    <aside className="flex h-full flex-col bg-slate-950 text-slate-100">
      {/* Header - sticky */}
      <header className="shrink-0 border-b border-slate-800 px-4 py-4 md:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Workspace</p>
            <h1 className="mt-1 truncate text-lg font-semibold">Agent Chat</h1>
          </div>
          <div className="flex items-center gap-2">
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 transition hover:border-violet-400 hover:text-violet-300"
                    onClick={handleCreateNew}
                    type="button"
                    aria-label="New conversation"
                  >
                    <MessageSquarePlus size={18} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">New conversation</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {/* Close button for mobile */}
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 transition hover:border-slate-600 lg:hidden"
              onClick={onClose}
              type="button"
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Connection status */}
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs">
          <span className={`h-2 w-2 rounded-full ${isConnected ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
          <span className="text-slate-400">{isConnected ? "Connected" : "Reconnecting"}</span>
        </div>
      </header>

      {/* Conversation list - scrollable */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 scrollbar-thin scrollbar-track-slate-900 scrollbar-thumb-slate-700">
        {isLoadingConversations && conversations.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-slate-500">
            <LoaderCircle size={20} className="animate-spin" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No conversations yet
          </div>
        ) : (
          <div className="space-y-2">
            {conversations.map((conversation) => {
              const active = conversation.id === activeConversationId;
              const isEditing = editingId === conversation.id;

              return (
                <div
                  key={conversation.id}
                  className={`group rounded-xl border transition-all duration-200 ${
                    active
                      ? "border-violet-500/50 bg-violet-500/10"
                      : "border-transparent hover:border-slate-800 hover:bg-slate-900/50"
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2 p-3">
                      <input
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-500/50 focus:border-violet-500 focus:ring-2"
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            const nextTitle = draftTitle.trim();
                            if (nextTitle) {
                              void renameConversation(conversation.id, nextTitle);
                            }
                            setEditingId(null);
                          }
                          if (event.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button
                          className="flex-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-500"
                          type="button"
                          onClick={() => {
                            const nextTitle = draftTitle.trim();
                            if (nextTitle) {
                              void renameConversation(conversation.id, nextTitle);
                            }
                            setEditingId(null);
                          }}
                        >
                          Save
                        </button>
                        <button
                          className="flex-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:border-slate-600 hover:bg-slate-800"
                          type="button"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 p-3">
                      <button
                        className="min-w-0 flex-1 text-left"
                        onClick={() => handleSelectConversation(conversation.id)}
                        type="button"
                      >
                        <p className={`truncate text-sm font-medium ${active ? "text-white" : "text-slate-200"}`}>
                          {conversation.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {conversation.message_count} message{conversation.message_count !== 1 ? "s" : ""}
                        </p>
                      </button>

                      {/* Actions - visible on hover or when active */}
                      <div className={`flex shrink-0 items-center gap-1 transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                        <TooltipProvider delayDuration={150}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-violet-400"
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(conversation.id);
                                  setDraftTitle(conversation.title);
                                }}
                              >
                                <Pencil size={12} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Edit title</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void removeConversation(conversation.id);
                                }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Delete</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Load more */}
        {hasMoreConversations && (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  className="mt-3 flex h-10 w-full items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 text-slate-400 transition hover:border-slate-700 hover:text-slate-300 disabled:opacity-50"
                  type="button"
                  disabled={isLoadingConversations}
                  onClick={() => void loadConversations()}
                >
                  {isLoadingConversations ? <LoaderCircle size={16} className="animate-spin" /> : <Rows3 size={16} />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{isLoadingConversations ? "Loading..." : "Load more"}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {/* Footer status */}
      <footer className="shrink-0 border-t border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Radio size={12} className={isConnected ? "text-emerald-400" : "text-amber-400"} />
          <span>Real-time WebSocket streaming</span>
        </div>
      </footer>
    </aside>
  );
};

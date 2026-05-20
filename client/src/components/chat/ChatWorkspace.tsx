import { useEffect } from "react";
import { History, Menu, Radio, Sparkles } from "lucide-react";

import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatMessageList } from "@/components/chat/ChatMessageList";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useChatSocket } from "@/hooks/useChatSocket";
import { useChatStore } from "@/store/chatStore";


interface ChatWorkspaceProps {
  onToggleSidebar: () => void;
}


export const ChatWorkspace = ({ onToggleSidebar }: ChatWorkspaceProps) => {
  const socketRef = useChatSocket();
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const beginSend = useChatStore((state) => state.beginSend);
  const error = useChatStore((state) => state.error);
  const isConnected = useChatStore((state) => state.isConnected);
  const loadConversations = useChatStore((state) => state.loadConversations);
  const loadMessages = useChatStore((state) => state.loadMessages);

  useEffect(() => {
    void loadConversations(true);
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConversationId) {
      return;
    }

    void loadMessages(activeConversationId, true);
  }, [activeConversationId, loadMessages]);

  const sendMessage = (text: string) => {
    const conversationId = beginSend(activeConversationId, text);
    const sent = socketRef.current?.send({ type: "chat.send", conversation_id: conversationId, content: text });
    if (!sent) {
      useChatStore.getState().setError("Unable to reach the WebSocket backend at /ws/chat");
    }
  };

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Header - sticky */}
      <header className="shrink-0 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          {/* Mobile menu button */}
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900 lg:hidden"
            onClick={onToggleSidebar}
            type="button"
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>

          {/* Logo */}
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Sparkles size={18} />
          </div>

          {/* Title */}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">Chat Workspace</h1>
          </div>

          {/* Info badges */}
          <TooltipProvider delayDuration={150}>
            <div className="hidden items-center gap-2 sm:flex">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-violet-300 hover:text-violet-600"
                    type="button"
                  >
                    <History size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>REST-loaded chat history</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border bg-white transition ${
                      isConnected
                        ? "border-emerald-200 text-emerald-500 hover:border-emerald-300"
                        : "border-amber-200 text-amber-500 hover:border-amber-300"
                    }`}
                    type="button"
                  >
                    <Radio size={16} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {isConnected ? "WebSocket connected - streaming enabled" : "WebSocket reconnecting..."}
                </TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        </div>
      )}

      {/* Messages area - scrollable */}
      <div className="flex-1 overflow-hidden">
        <div className="mx-auto h-full max-w-4xl px-4 py-4 sm:px-6">
          <ChatMessageList />
        </div>
      </div>

      {/* Composer - sticky bottom */}
      <div className="shrink-0 border-t border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-sm sm:px-6 sm:py-4">
        <div className="mx-auto max-w-4xl">
          <ChatComposer onSend={sendMessage} />
        </div>
      </div>
    </div>
  );
};

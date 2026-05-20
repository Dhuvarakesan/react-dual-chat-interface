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
  const abortStream = useChatStore((state) => state.abortStream);
  const error = useChatStore((state) => state.error);
  const isConnected = useChatStore((state) => state.isConnected);
  const isStreaming = useChatStore((state) => state.isStreaming);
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

  const abortMessage = () => {
    if (!isStreaming) {
      return;
    }

    const sent = socketRef.current?.send({ type: "chat.abort", conversation_id: activeConversationId });
    if (!sent) {
      useChatStore.getState().setError("Unable to reach the WebSocket backend at /ws/chat");
      abortStream();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-slate-50 via-white to-slate-100">
      {/* Header - sticky */}
      <header className="sticky top-0 z-10 shrink-0 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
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
            <p className="hidden text-xs text-slate-500 sm:block">
              Responsive layout with persistent history and live streaming status
            </p>
          </div>

          {/* Info badges */}
          <TooltipProvider delayDuration={150}>
            <div className="hidden items-center gap-2 sm:flex">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
                    <History size={15} />
                    <span>History ready</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>REST-loaded chat history</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    className={`inline-flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-xs font-medium shadow-sm transition ${
                      isConnected
                        ? "border-emerald-200 text-emerald-600"
                        : "border-amber-200 text-amber-600"
                    }`}
                  >
                    <Radio size={15} />
                    <span>{isConnected ? "Live" : "Reconnecting"}</span>
                  </div>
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
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto flex h-full max-w-5xl min-h-0 flex-col px-3 py-3 sm:px-6 sm:py-4">
          <ChatMessageList />
        </div>
      </div>

      {/* Composer - sticky bottom */}
      <div className="sticky bottom-0 shrink-0 border-t border-slate-200/80 bg-white/92 px-3 py-3 backdrop-blur-md sm:px-6 sm:py-4">
        <div className="mx-auto max-w-5xl">
          <ChatComposer onSend={sendMessage} onAbort={abortMessage} />
        </div>
      </div>
    </div>
  );
};

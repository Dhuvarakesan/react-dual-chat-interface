import { useEffect } from "react";
import { Menu, MessageSquareDashed, Wifi, WifiOff } from "lucide-react";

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
    <div className="flex min-h-0 flex-1 flex-col bg-slate-50">
      {/* Header - minimal top bar */}
      <header className="sticky top-0 z-10 shrink-0 border-b border-slate-200/60 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          {/* Mobile menu button */}
          <button
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            onClick={onToggleSidebar}
            type="button"
            aria-label="Open sidebar"
          >
            <Menu size={20} />
          </button>

          {/* Logo and title */}
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
              <MessageSquareDashed size={16} />
            </div>
            <span className="text-sm font-semibold text-slate-800">AI Assistant</span>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Connection status indicator */}
          <TooltipProvider delayDuration={100}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    isConnected
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {isConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
                  <span className="hidden sm:inline">{isConnected ? "Connected" : "Reconnecting"}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {isConnected ? "Real-time streaming active" : "Attempting to reconnect..."}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-4 py-2.5 sm:px-6">
          <p className="text-sm text-rose-700">{error}</p>
        </div>
      )}

      {/* Messages area - full width scrollable */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full min-h-0 flex-col px-4 py-4 sm:px-6 lg:px-8">
          <ChatMessageList />
        </div>
      </div>

      {/* Composer - sticky bottom */}
      <div className="shrink-0 border-t border-slate-200/60 bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <ChatComposer onSend={sendMessage} onAbort={abortMessage} />
        </div>
      </div>
    </div>
  );
};

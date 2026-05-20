import { useEffect } from "react";
import { PanelLeftClose, Sparkles } from "lucide-react";

import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatMessageList } from "@/components/chat/ChatMessageList";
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

  useEffect(() => {
    if (!activeConversationId || !socketRef.current || !isConnected) {
      return;
    }

    socketRef.current.send({ type: "conversation.load", conversation_id: activeConversationId });
  }, [activeConversationId, isConnected, socketRef]);

  const sendMessage = (text: string) => {
    const conversationId = beginSend(activeConversationId, text);
    const sent = socketRef.current?.send({ type: "chat.send", conversation_id: conversationId, content: text });
    if (!sent) {
      useChatStore.getState().setError("Unable to reach the WebSocket backend at /ws/chat");
    }
  };

  return (
    <section className="flex min-h-screen flex-1 flex-col bg-[radial-gradient(circle_at_top,_rgba(124,58,237,0.12),_transparent_32%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        <header className="mb-6 flex items-center justify-between gap-4 rounded-[28px] border border-white/60 bg-white/70 px-5 py-4 shadow-sm backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 lg:hidden"
              onClick={onToggleSidebar}
              type="button"
              aria-label="Toggle sidebar"
            >
              <PanelLeftClose size={18} />
            </button>
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Single chat workspace</h2>
              <p className="text-sm text-slate-500">WebSocket streaming, persistent history, modular agent orchestration</p>
            </div>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-1 flex-col rounded-[32px] border border-white/70 bg-white/60 p-4 shadow-xl backdrop-blur sm:p-6">
          <ChatMessageList />
          <ChatComposer onSend={sendMessage} />
        </div>
      </div>
    </section>
  );
};

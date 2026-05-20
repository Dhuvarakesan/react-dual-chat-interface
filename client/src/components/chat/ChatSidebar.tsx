import { MessageSquarePlus, Radio } from "lucide-react";

import { useChatStore } from "@/store/chatStore";


export const ChatSidebar = () => {
  const conversations = useChatStore((state) => state.conversations);
  const activeConversationId = useChatStore((state) => state.activeConversationId);
  const isConnected = useChatStore((state) => state.isConnected);
  const createDraftConversation = useChatStore((state) => state.createDraftConversation);
  const selectConversation = useChatStore((state) => state.selectConversation);

  return (
    <aside className="flex h-full w-full max-w-[320px] flex-col border-r border-slate-800 bg-slate-950 text-slate-100">
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Workspace</p>
            <h1 className="mt-2 text-xl font-semibold">Agent Chat</h1>
          </div>
          <button
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 transition hover:border-violet-400 hover:text-violet-300"
            onClick={() => createDraftConversation()}
            type="button"
            aria-label="New conversation"
          >
            <MessageSquarePlus size={18} />
          </button>
        </div>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-300">
          <Radio size={12} className={isConnected ? "text-emerald-400" : "text-amber-400"} />
          {isConnected ? "WebSocket connected" : "Reconnecting"}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-2">
          {conversations.map((conversation) => {
            const active = conversation.id === activeConversationId;
            return (
              <button
                key={conversation.id}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-violet-500 bg-violet-500/10 text-white"
                    : "border-transparent bg-slate-900 text-slate-300 hover:border-slate-700 hover:bg-slate-900/80"
                }`}
                onClick={() => selectConversation(conversation.id)}
                type="button"
              >
                <div className="truncate text-sm font-medium">{conversation.title}</div>
                <div className="mt-1 text-xs text-slate-400">
                  {conversation.message_count} messages
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

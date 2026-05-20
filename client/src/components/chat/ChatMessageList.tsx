import { useEffect, useRef } from "react";
import { Bot, User } from "lucide-react";

import { useChatStore } from "@/store/chatStore";


export const ChatMessageList = () => {
  const messages = useChatStore((state) => state.messages);
  const isStreaming = useChatStore((state) => state.isStreaming);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
  }, [messages, isStreaming]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-[28px] border border-dashed border-slate-300 bg-white/70 p-10 text-center text-slate-500">
        Start a conversation to stream responses from the LangGraph agent system.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex-1 space-y-4 overflow-y-auto pr-2">
      {messages.map((message) => {
        const isAssistant = message.role === "assistant";
        return (
          <article
            key={message.id}
            className={`flex gap-3 ${isAssistant ? "justify-start" : "justify-end"}`}
          >
            {isAssistant && (
              <div className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-white">
                <Bot size={18} />
              </div>
            )}
            <div
              className={`max-w-[80%] rounded-[24px] px-4 py-3 shadow-sm ${
                isAssistant
                  ? "bg-white text-slate-800 ring-1 ring-slate-200"
                  : "bg-violet-600 text-white"
              }`}
            >
              <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
              {message.agent_name && (
                <p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-slate-400">
                  {message.agent_name} agent
                </p>
              )}
            </div>
            {!isAssistant && (
              <div className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-200 text-slate-700">
                <User size={18} />
              </div>
            )}
          </article>
        );
      })}
      {isStreaming && (
        <div className="flex items-center gap-2 px-3 text-sm text-slate-500">
          <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-violet-500" />
          Streaming response
        </div>
      )}
    </div>
  );
};

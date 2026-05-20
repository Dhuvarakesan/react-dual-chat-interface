import { FormEvent } from "react";
import { SendHorizonal } from "lucide-react";

import { useChatStore } from "@/store/chatStore";


interface ChatComposerProps {
  onSend: (text: string) => void;
}


export const ChatComposer = ({ onSend }: ChatComposerProps) => {
  const input = useChatStore((state) => state.input);
  const setInput = useChatStore((state) => state.setInput);
  const isStreaming = useChatStore((state) => state.isStreaming);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = input.trim();
    if (!value || isStreaming) {
      return;
    }
    onSend(value);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 rounded-[28px] border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-end gap-3">
        <textarea
          className="min-h-[76px] flex-1 resize-none rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-violet-400 focus:bg-white"
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask the multi-agent system anything..."
          value={input}
        />
        <button
          className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!input.trim() || isStreaming}
          type="submit"
          aria-label="Send message"
        >
          <SendHorizonal size={18} />
        </button>
      </div>
    </form>
  );
};

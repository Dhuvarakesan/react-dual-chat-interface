import { FormEvent, KeyboardEvent, useRef } from "react";
import { SendHorizonal, Square } from "lucide-react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useChatStore } from "@/store/chatStore";


interface ChatComposerProps {
  onSend: (text: string) => void;
  onAbort: () => void;
}


export const ChatComposer = ({ onSend, onAbort }: ChatComposerProps) => {
  const input = useChatStore((state) => state.input);
  const setInput = useChatStore((state) => state.setInput);
  const isStreaming = useChatStore((state) => state.isStreaming);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleSubmit = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const value = input.trim();
    if (!value || isStreaming) {
      return;
    }
    onSend(value);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift)
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const handleInput = () => {
    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-1.5 transition focus-within:border-slate-300 focus-within:bg-white focus-within:shadow-sm sm:gap-3 sm:p-2">
        <textarea
          ref={textareaRef}
          className="max-h-[160px] min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none sm:min-h-[44px]"
          onChange={(event) => {
            setInput(event.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Message AI Assistant..."
          value={input}
          rows={1}
        />
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              {isStreaming ? (
                <button
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white transition hover:bg-rose-500 sm:h-10 sm:w-10"
                  onClick={onAbort}
                  type="button"
                  aria-label="Stop generation"
                >
                  <Square size={16} fill="currentColor" />
                </button>
              ) : (
                <button
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white transition hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:bg-none disabled:bg-slate-200 disabled:text-slate-400 sm:h-10 sm:w-10"
                  disabled={!input.trim()}
                  type="submit"
                  aria-label="Send message"
                >
                  <SendHorizonal size={16} />
                </button>
              )}
            </TooltipTrigger>
            <TooltipContent side="top">
              {isStreaming ? "Stop generation" : !input.trim() ? "Type a message" : "Send message (Enter)"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <p className="mt-1.5 text-center text-[11px] text-slate-400">
        <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Enter</kbd> to send
        <span className="mx-1.5 text-slate-300">|</span>
        <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">Shift+Enter</kbd> for new line
      </p>
    </form>
  );
};

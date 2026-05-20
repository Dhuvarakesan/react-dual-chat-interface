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
      <div className="rounded-[28px] border border-slate-200/90 bg-white/95 p-2 shadow-lg shadow-slate-200/50 transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-500/10 sm:p-3">
        <div className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          className="max-h-[200px] min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-800 placeholder-slate-400 outline-none sm:min-h-[52px] sm:px-3"
          onChange={(event) => {
            setInput(event.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type a message... (Enter to send, Shift+Enter for new line)"
          value={input}
          rows={1}
        />
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              {isStreaming ? (
                <button
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white transition hover:bg-rose-500 sm:h-11 sm:w-11"
                  onClick={onAbort}
                  type="button"
                  aria-label="Stop generation"
                >
                  <Square size={18} fill="currentColor" />
                </button>
              ) : (
                <button
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 sm:h-11 sm:w-11"
                  disabled={!input.trim()}
                  type="submit"
                  aria-label="Send message"
                >
                  <SendHorizonal size={18} />
                </button>
              )}
            </TooltipTrigger>
            <TooltipContent side="top">
              {isStreaming ? "Stop generation" : !input.trim() ? "Type a message" : "Send message"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 px-2 pb-1 sm:px-3">
          <p className="text-[11px] text-slate-400 sm:text-xs">
            Press <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> to send,{" "}
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Shift+Enter</kbd> for new line
          </p>
          <p className="shrink-0 text-[11px] font-medium text-slate-400">
            {input.trim().length}/2000
          </p>
        </div>
      </div>
    </form>
  );
};

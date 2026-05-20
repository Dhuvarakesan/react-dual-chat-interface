import { create } from "zustand";

import type { ChatMessage, ConversationSummary, SocketEvent } from "@/types/chat";

interface ChatState {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  input: string;
  isConnected: boolean;
  isStreaming: boolean;
  error: string | null;
  setInput: (value: string) => void;
  selectConversation: (conversationId: string) => void;
  createDraftConversation: () => string;
  beginSend: (conversationId: string | null, text: string) => string;
  applySocketEvent: (event: SocketEvent) => void;
  setConnection: (value: boolean) => void;
  setError: (value: string | null) => void;
}

const createConversationId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `conv-${Date.now()}`;
};

const createMessageId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}`;
};

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: [],
  input: "",
  isConnected: false,
  isStreaming: false,
  error: null,
  setInput: (value) => set({ input: value }),
  selectConversation: (conversationId) => set({ activeConversationId: conversationId }),
  createDraftConversation: () => {
    const conversationId = createConversationId();
    const draft: ConversationSummary = {
      id: conversationId,
      title: "New conversation",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      message_count: 0,
    };
    set((state) => ({
      activeConversationId: conversationId,
      conversations: [draft, ...state.conversations.filter((item) => item.id !== conversationId)],
      messages: [],
    }));
    return conversationId;
  },
  beginSend: (conversationId, text) => {
    const ensuredConversationId = conversationId ?? createConversationId();
    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: text,
      created_at: new Date().toISOString(),
      metadata: { pending: true },
    };

    set((state) => {
      const existing = state.conversations.find((item) => item.id === ensuredConversationId);
      const nextSummary: ConversationSummary = existing ?? {
        id: ensuredConversationId,
        title: text.slice(0, 40) || "New conversation",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        message_count: state.messages.length + 1,
      };

      return {
        input: "",
        error: null,
        activeConversationId: ensuredConversationId,
        isStreaming: true,
        messages: [...state.messages, userMessage],
        conversations: [
          { ...nextSummary, updated_at: new Date().toISOString() },
          ...state.conversations.filter((item) => item.id !== ensuredConversationId),
        ],
      };
    });

    return ensuredConversationId;
  },
  applySocketEvent: (event) => {
    set((state) => {
      if (event.type === "conversation.list") {
        const conversations = event.conversations ?? [];
        return {
          conversations,
          activeConversationId: state.activeConversationId ?? conversations[0]?.id ?? null,
        };
      }

      if (event.type === "conversation.detail") {
        return {
          activeConversationId: event.conversation_id ?? state.activeConversationId,
          messages: event.messages ?? [],
          isStreaming: false,
        };
      }

      if (event.type === "chat.chunk") {
        const conversationId = event.conversation_id ?? state.activeConversationId;
        const existingIndex = state.messages.findIndex((message) => message.id === event.message_id);
        const assistantMessage: ChatMessage = {
          id: event.message_id ?? createMessageId(),
          role: "assistant",
          content: event.text ?? "",
          created_at: new Date().toISOString(),
          agent_name: event.agent_name,
          metadata: { streaming: true },
        };

        const messages = [...state.messages];
        if (existingIndex >= 0) {
          messages[existingIndex] = { ...messages[existingIndex], content: event.text ?? messages[existingIndex].content };
        } else {
          messages.push(assistantMessage);
        }

        return {
          activeConversationId: conversationId,
          messages,
          isStreaming: true,
        };
      }

      if (event.type === "chat.done") {
        return {
          activeConversationId: event.conversation_id ?? state.activeConversationId,
          messages: event.messages ?? state.messages,
          conversations: event.conversations ?? state.conversations,
          isStreaming: false,
        };
      }

      if (event.type === "error") {
        return { error: event.error ?? "Unknown server error", isStreaming: false };
      }

      return state;
    });
  },
  setConnection: (value) => set({ isConnected: value }),
  setError: (value) => set({ error: value }),
}));

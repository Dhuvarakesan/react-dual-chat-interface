import { create } from "zustand";

import {
  deleteConversation,
  deleteMessage,
  fetchChats,
  fetchConversationMessages,
  updateConversation,
  updateMessage,
} from "@/lib/api";
import type { ChatMessage, ConversationSummary, SocketEvent } from "@/types/chat";


interface ChatState {
  conversations: ConversationSummary[];
  conversationsCursor: string | null;
  hasMoreConversations: boolean;
  activeConversationId: string | null;
  messagesByConversation: Record<string, ChatMessage[]>;
  messageCursorByConversation: Record<string, string | null>;
  hasMoreMessagesByConversation: Record<string, boolean>;
  input: string;
  isConnected: boolean;
  isStreaming: boolean;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  error: string | null;
  setInput: (value: string) => void;
  setActiveConversation: (conversationId: string | null) => void;
  createDraftConversation: () => string;
  loadConversations: (reset?: boolean) => Promise<void>;
  loadMessages: (conversationId: string, reset?: boolean) => Promise<void>;
  beginSend: (conversationId: string | null, text: string) => string;
  abortStream: () => void;
  applySocketEvent: (event: SocketEvent) => void;
  renameConversation: (conversationId: string, title: string) => Promise<void>;
  removeConversation: (conversationId: string) => Promise<void>;
  editMessage: (messageId: string, content: string) => Promise<void>;
  removeMessage: (messageId: string) => Promise<void>;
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
  conversationsCursor: null,
  hasMoreConversations: false,
  activeConversationId: null,
  messagesByConversation: {},
  messageCursorByConversation: {},
  hasMoreMessagesByConversation: {},
  input: "",
  isConnected: false,
  isStreaming: false,
  isLoadingConversations: false,
  isLoadingMessages: false,
  error: null,
  setInput: (value) => set({ input: value }),
  setActiveConversation: (conversationId) => set({ activeConversationId: conversationId }),
  createDraftConversation: () => {
    const conversationId = createConversationId();
    const draft: ConversationSummary = {
      id: conversationId,
      title: "New conversation",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      message_count: 0,
      metadata: { draft: true },
    };

    set((state) => ({
      activeConversationId: conversationId,
      conversations: [draft, ...state.conversations.filter((item) => item.id !== conversationId)],
      messagesByConversation: { ...state.messagesByConversation, [conversationId]: [] },
    }));

    return conversationId;
  },
  loadConversations: async (reset = false) => {
    const { conversationsCursor, isLoadingConversations } = get();
    if (isLoadingConversations) {
      return;
    }

    set({ isLoadingConversations: true, error: null });
    try {
      const response = await fetchChats(reset ? undefined : conversationsCursor ?? undefined);
      set((state) => ({
        conversations: reset
          ? response.items
          : [...state.conversations, ...response.items.filter((item) => !state.conversations.some((existing) => existing.id === item.id))],
        conversationsCursor: response.page.next_cursor,
        hasMoreConversations: response.page.has_more,
        activeConversationId: state.activeConversationId ?? response.items[0]?.id ?? null,
        isLoadingConversations: false,
      }));
    } catch (error) {
      set({
        isLoadingConversations: false,
        error: error instanceof Error ? error.message : "Failed to load conversations",
      });
    }
  },
  loadMessages: async (conversationId, reset = false) => {
    const { isLoadingMessages, messageCursorByConversation } = get();
    if (isLoadingMessages) {
      return;
    }

    set({ isLoadingMessages: true, error: null });
    try {
      const response = await fetchConversationMessages(
        conversationId,
        reset ? undefined : messageCursorByConversation[conversationId] ?? undefined,
      );

      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: reset
            ? response.items
            : [...response.items, ...(state.messagesByConversation[conversationId] ?? [])],
        },
        messageCursorByConversation: {
          ...state.messageCursorByConversation,
          [conversationId]: response.page.next_cursor,
        },
        hasMoreMessagesByConversation: {
          ...state.hasMoreMessagesByConversation,
          [conversationId]: response.page.has_more,
        },
        isLoadingMessages: false,
      }));
    } catch (error) {
      set({
        isLoadingMessages: false,
        error: error instanceof Error ? error.message : "Failed to load messages",
      });
    }
  },
  beginSend: (conversationId, text) => {
    const ensuredConversationId = conversationId ?? createConversationId();
    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: text,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      metadata: { pending: true },
    };

    set((state) => {
      const existing = state.conversations.find((item) => item.id === ensuredConversationId);
      const currentMessages = state.messagesByConversation[ensuredConversationId] ?? [];
      const nextSummary: ConversationSummary = existing ?? {
        id: ensuredConversationId,
        title: text.slice(0, 40) || "New conversation",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        message_count: currentMessages.length + 1,
        metadata: { draft: !existing },
      };

      return {
        input: "",
        error: null,
        activeConversationId: ensuredConversationId,
        isStreaming: true,
        messagesByConversation: {
          ...state.messagesByConversation,
          [ensuredConversationId]: [...currentMessages, userMessage],
        },
        conversations: [
          { ...nextSummary, updated_at: new Date().toISOString(), message_count: currentMessages.length + 1 },
          ...state.conversations.filter((item) => item.id !== ensuredConversationId),
        ],
      };
    });

    return ensuredConversationId;
  },
  abortStream: () => {
    set({ isStreaming: false });
  },
  applySocketEvent: (event) => {
    set((state) => {
      if (event.type === "chat.chunk") {
        const conversationId = event.conversation_id ?? state.activeConversationId;
        if (!conversationId) {
          return state;
        }

        const conversationMessages = [...(state.messagesByConversation[conversationId] ?? [])];
        const existingIndex = conversationMessages.findIndex((message) => message.id === event.message_id);
        const assistantMessage: ChatMessage = {
          id: event.message_id ?? createMessageId(),
          role: "assistant",
          content: event.text ?? "",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          agent_name: event.agent_name,
          metadata: { streaming: true },
        };

        if (existingIndex >= 0) {
          conversationMessages[existingIndex] = {
            ...conversationMessages[existingIndex],
            content: event.text ?? conversationMessages[existingIndex].content,
            metadata: { ...(conversationMessages[existingIndex].metadata ?? {}), streaming: true },
          };
        } else {
          conversationMessages.push(assistantMessage);
        }

        return {
          activeConversationId: conversationId,
          messagesByConversation: { ...state.messagesByConversation, [conversationId]: conversationMessages },
          isStreaming: true,
        };
      }

      if (event.type === "chat.done") {
        const conversationId = event.conversation_id ?? state.activeConversationId;
        if (!conversationId) {
          return { isStreaming: false } as Partial<ChatState>;
        }

        return {
          activeConversationId: conversationId,
          conversations: event.conversations ?? state.conversations,
          isStreaming: false,
        };
      }

      if (event.type === "chat.aborted") {
        const conversationId = event.conversation_id ?? state.activeConversationId;
        if (!conversationId) {
          return { isStreaming: false } as Partial<ChatState>;
        }

        const conversationMessages = [...(state.messagesByConversation[conversationId] ?? [])];
        const existingIndex = event.message_id
          ? conversationMessages.findIndex((message) => message.id === event.message_id)
          : -1;

        if (existingIndex >= 0) {
          conversationMessages[existingIndex] = {
            ...conversationMessages[existingIndex],
            content: event.text ?? conversationMessages[existingIndex].content,
            updated_at: new Date().toISOString(),
            metadata: {
              ...(conversationMessages[existingIndex].metadata ?? {}),
              streaming: false,
              aborted: true,
            },
          };
        }

        return {
          activeConversationId: conversationId,
          messagesByConversation: { ...state.messagesByConversation, [conversationId]: conversationMessages },
          isStreaming: false,
        };
      }

      if (event.type === "error") {
        return { error: event.error ?? "Unknown server error", isStreaming: false };
      }

      return state;
    });
  },
  renameConversation: async (conversationId, title) => {
    const updated = await updateConversation(conversationId, title);
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation.id === conversationId ? updated : conversation,
      ),
    }));
  },
  removeConversation: async (conversationId) => {
    await deleteConversation(conversationId);
    set((state) => {
      const conversations = state.conversations.filter((conversation) => conversation.id !== conversationId);
      const { [conversationId]: _removedMessages, ...messagesByConversation } = state.messagesByConversation;
      const { [conversationId]: _removedCursor, ...messageCursorByConversation } = state.messageCursorByConversation;
      const { [conversationId]: _removedHasMore, ...hasMoreMessagesByConversation } = state.hasMoreMessagesByConversation;

      return {
        conversations,
        activeConversationId:
          state.activeConversationId === conversationId ? (conversations[0]?.id ?? null) : state.activeConversationId,
        messagesByConversation,
        messageCursorByConversation,
        hasMoreMessagesByConversation,
      };
    });
  },
  editMessage: async (messageId, content) => {
    const updated = await updateMessage(messageId, content);
    set((state) => ({
      messagesByConversation: Object.fromEntries(
        Object.entries(state.messagesByConversation).map(([conversationId, messages]) => [
          conversationId,
          messages.map((message) => (message.id === messageId ? updated : message)),
        ]),
      ),
    }));
  },
  removeMessage: async (messageId) => {
    await deleteMessage(messageId);
    set((state) => ({
      messagesByConversation: Object.fromEntries(
        Object.entries(state.messagesByConversation).map(([conversationId, messages]) => [
          conversationId,
          messages.filter((message) => message.id !== messageId),
        ]),
      ),
    }));
  },
  setConnection: (value) => set({ isConnected: value }),
  setError: (value) => set({ error: value }),
}));

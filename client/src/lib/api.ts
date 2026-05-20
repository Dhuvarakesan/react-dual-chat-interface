import type { ChatMessage, ConversationListResponse, ConversationSummary, MessageListResponse } from "@/types/chat";


const createApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  return `${window.location.origin}/api`;
};


const API_BASE_URL = createApiBaseUrl();


async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }
  return response.json() as Promise<T>;
}


export async function fetchChats(cursor?: string, limit = 20): Promise<ConversationListResponse> {
  const url = new URL(`${API_BASE_URL}/conversations`);
  url.searchParams.set("limit", String(limit));
  if (cursor) {
    url.searchParams.set("cursor", cursor);
  }

  return parseJson<ConversationListResponse>(await fetch(url));
}


export async function fetchConversationMessages(
  conversationId: string,
  cursor?: string,
  limit = 50,
): Promise<MessageListResponse> {
  const url = new URL(`${API_BASE_URL}/conversations/${conversationId}/messages`);
  url.searchParams.set("limit", String(limit));
  if (cursor) {
    url.searchParams.set("cursor", cursor);
  }

  return parseJson<MessageListResponse>(await fetch(url));
}


export async function updateConversation(conversationId: string, title: string): Promise<ConversationSummary> {
  return parseJson<ConversationSummary>(
    await fetch(`${API_BASE_URL}/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    }),
  );
}


export async function deleteConversation(conversationId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/conversations/${conversationId}`, { method: "DELETE" });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }
}


export async function updateMessage(messageId: string, content: string): Promise<ChatMessage> {
  return parseJson<ChatMessage>(
    await fetch(`${API_BASE_URL}/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    }),
  );
}


export async function deleteMessage(messageId: string, softDelete = true): Promise<void> {
  const url = new URL(`${API_BASE_URL}/messages/${messageId}`);
  url.searchParams.set("soft_delete", String(softDelete));
  const response = await fetch(url, { method: "DELETE" });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }
}

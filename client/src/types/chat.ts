export type ChatRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  created_at: string;
  agent_name?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  metadata?: Record<string, unknown>;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface SocketEvent {
  type: string;
  conversation_id?: string;
  message_id?: string;
  text?: string;
  delta?: string;
  role?: ChatRole;
  agent_name?: string;
  conversations?: ConversationSummary[];
  messages?: ChatMessage[];
  error?: string;
}

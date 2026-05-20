import type { SocketEvent } from "@/types/chat";

export interface ChatSocketHandlers {
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (message: string) => void;
  onEvent: (event: SocketEvent) => void;
}

const createSocketUrl = () => {
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${window.location.host}/ws/chat`;
};

export class ChatSocketClient {
  private socket: WebSocket | null = null;
  private handlers: ChatSocketHandlers;

  constructor(handlers: ChatSocketHandlers) {
    this.handlers = handlers;
  }

  connect() {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) {
      return;
    }

    this.socket = new WebSocket(createSocketUrl());

    this.socket.onopen = () => {
      this.handlers.onOpen?.();
    };

    this.socket.onclose = () => {
      this.handlers.onClose?.();
    };

    this.socket.onerror = () => {
      this.handlers.onError?.("WebSocket connection error");
    };

    this.socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as SocketEvent;
        this.handlers.onEvent(payload);
      } catch {
        this.handlers.onError?.("Failed to parse server event");
      }
    };
  }

  send(payload: Record<string, unknown>) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("Socket is not connected");
    }

    this.socket.send(JSON.stringify(payload));
  }

  disconnect() {
    this.socket?.close();
    this.socket = null;
  }
}

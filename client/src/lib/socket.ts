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
  private pendingMessages: string[] = [];
  private reconnectTimer: number | null = null;
  private shouldReconnect = true;

  constructor(handlers: ChatSocketHandlers) {
    this.handlers = handlers;
  }

  connect() {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) {
      return;
    }

    this.clearReconnectTimer();
    this.shouldReconnect = true;

    this.socket = new WebSocket(createSocketUrl());

    this.socket.onopen = () => {
      for (const message of this.pendingMessages) {
        this.socket?.send(message);
      }
      this.pendingMessages = [];
      this.handlers.onOpen?.();
    };

    this.socket.onclose = () => {
      this.handlers.onClose?.();
      this.socket = null;
      if (this.shouldReconnect) {
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 1000);
      }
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
    const serialized = JSON.stringify(payload);

    if (!this.socket || this.socket.readyState === WebSocket.CLOSED) {
      this.handlers.onError?.("WebSocket is not connected to the backend");
      return false;
    }

    if (this.socket.readyState === WebSocket.CONNECTING) {
      this.pendingMessages.push(serialized);
      return true;
    }

    if (this.socket.readyState !== WebSocket.OPEN) {
      this.handlers.onError?.("WebSocket is not ready");
      return false;
    }

    this.socket.send(serialized);
    return true;
  }

  disconnect() {
    this.shouldReconnect = false;
    this.clearReconnectTimer();
    this.socket?.close();
    this.socket = null;
    this.pendingMessages = [];
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

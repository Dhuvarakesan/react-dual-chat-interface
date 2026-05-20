import { useEffect, useRef } from "react";

import { ChatSocketClient } from "@/lib/socket";
import { useChatStore } from "@/store/chatStore";


export const useChatSocket = () => {
  const applySocketEvent = useChatStore((state) => state.applySocketEvent);
  const setConnection = useChatStore((state) => state.setConnection);
  const setError = useChatStore((state) => state.setError);
  const socketRef = useRef<ChatSocketClient | null>(null);

  useEffect(() => {
    const client = new ChatSocketClient({
      onOpen: () => setConnection(true),
      onClose: () => setConnection(false),
      onError: (message) => setError(message),
      onEvent: (event) => applySocketEvent(event),
    });

    client.connect();
    socketRef.current = client;

    return () => {
      client.disconnect();
    };
  }, [applySocketEvent, setConnection, setError]);

  return socketRef;
};

# Client (React + Vite)

## Overview
Single chat workspace with:
- Conversation history sidebar
- WebSocket-only streaming chat transport
- Centralized socket client and Zustand state
- Minimal component structure focused on the production chat flow

## Folder Structure
```text
src/
  components/chat/   Chat UI building blocks
  hooks/             Socket lifecycle hooks
  lib/               Shared socket client
  store/             Zustand chat store
  types/             Shared frontend chat types
```

## Run
```bash
cd client
npm install
npm run dev
```

The Vite dev server runs on port 8080 and proxies:
- `/api` -> `http://localhost:8000/api`
- `/ws` -> `ws://localhost:8000/ws`

## Runtime Flow
- The app opens one WebSocket connection to `/ws/chat`
- On connect, the server returns the conversation list
- Selecting a conversation requests its stored messages
- Sending a message streams assistant chunks and then syncs the full stored conversation state

## Key Files
- `src/store/chatStore.ts` - application state for conversations, messages, streaming, and connection status
- `src/lib/socket.ts` - centralized WebSocket client
- `src/hooks/useChatSocket.ts` - lifecycle hook for socket connection
- `src/components/chat/` - single chat workspace UI

## Notes
- The frontend expects the backend WebSocket endpoint at `/ws/chat`
- HTTP is used only for supporting backend APIs such as history retrieval endpoints under `/api`

# Backend design plan for REST + SSE + WebSocket streaming

## Context summary
- Current backend uses a compiled LangGraph with Postgres checkpointing and exposes REST endpoints for chat and history. See [`server/main.py`](server/main.py:1).
- The current REST flow uses `Graph.invoke` and persists messages via the checkpointer. See [`Graph.invoke`](server/main.py:362).

## Goals
- Add streaming support over SSE and WebSocket with token-level deltas.
- Keep existing REST endpoints for batch responses and history.
- Reuse existing LangGraph state, memory, and routing with minimal changes.

## Proposed API surface

### REST
1. `POST /chat`
   - Existing batch endpoint, keep behavior.
   - Request: [`ChatRequest`](server/main.py:328)
   - Response: `{ ok, conversation_id, messages }`

2. `GET /chat/{conversation_id}`
   - Existing history endpoint, keep behavior.

3. `GET /chat/{conversation_id}/state`
   - Existing state endpoint, keep behavior.

4. `GET /chat/{conversation_id}/checkpoints?limit=10`
   - Existing checkpoint list endpoint, keep behavior.

### Streaming
5. `POST /chat/stream` (SSE)
   - New endpoint that returns `text/event-stream`.
   - Accepts the same request as `POST /chat`.
   - Emits token deltas and final message.

6. `WS /ws/chat`
   - New WebSocket endpoint for bidirectional streaming.
   - Client sends a `start` event with the same payload as `POST /chat`.
   - Server streams token deltas and final message.

## Data contracts

### REST request
```json
{
  "id": "thread-123",
  "question": "What is 3 + 4?",
  "metadata": { "client": "web", "mode": "batch" }
}
```

### REST response
```json
{
  "ok": true,
  "conversation_id": "thread-123",
  "messages": [
    { "role": "user", "content": "What is 3 + 4?" },
    { "role": "assistant", "content": "7" }
  ]
}
```

### SSE events
Each event is a JSON object wrapped in SSE. Suggested `event` types:
- `meta` for run identifiers and routing info
- `delta` for token-level text
- `final` for the completed assistant message
- `error` for errors
- `done` to close the stream

SSE event envelope:
```
event: delta
data: {"type":"delta","conversation_id":"thread-123","run_id":"...","index":4,"content":"7"}

```

### WebSocket messages
Client -> server
```json
{ "type": "start", "payload": { "id": "thread-123", "question": "..." } }
```
Server -> client
```json
{ "type": "delta", "conversation_id": "thread-123", "run_id": "...", "index": 4, "content": "7" }
```
```json
{ "type": "final", "conversation_id": "thread-123", "message": { "role": "assistant", "content": "7" } }
```
```json
{ "type": "done", "conversation_id": "thread-123" }
```

## Streaming approach

### High-level flow
```mermaid
flowchart TD
    A[Client sends question] --> B[FastAPI endpoint]
    B --> C[LangGraph astream]
    C --> D[Token deltas]
    D --> E[SSE or WebSocket]
    C --> F[Final message]
    F --> G[Persist to Postgres checkpointer]
```

### LangGraph integration
- Keep `Graph.invoke` for batch responses.
- Add streaming path with `Graph.astream` or `Graph.stream`.
- Use `stream_mode` to receive message deltas or state updates.
- For token-level streaming, enable streaming on the model and surface token callbacks.

Recommended integration path:
1. Configure `AzureChatOpenAI` with `streaming=True` for streaming flows.
2. For general agent: use `await Llm.astream([...])` or a callback handler that yields tokens.
3. For math agent: use `await MathAgent.astream({"messages": ...})` if supported by the agent, or rely on model callbacks in the graph stream.
4. In the streaming endpoint, iterate async events from the graph and emit `delta` events.

Notes:
- LangGraph commonly supports:
  - `Graph.stream(inputs, config, stream_mode="messages")`
  - `Graph.astream(inputs, config, stream_mode="messages")`
- When using `stream_mode="messages"`, compare the latest assistant message length and emit only the new substring as a `delta` event.

### SSE endpoint behavior
- Accept JSON body like `POST /chat`.
- Create `async def event_generator()` that:
  - calls `Graph.astream` with the same `thread_id` config
  - tracks `assistant_text` and yields `delta` on new text
  - yields `final` then `done`
- Use `StreamingResponse` with `media_type="text/event-stream"`.

### WebSocket endpoint behavior
- On `start` message, run the same stream as SSE.
- Push `delta`, `final`, `done` messages over the socket.
- Optionally support `cancel` to stop the active task.

## Error handling and cancellation
- If client disconnects, stop the generator and close the stream.
- Send `error` event on exceptions and then `done`.
- For WebSocket, catch `WebSocketDisconnect` and cancel streaming task.

## Dependency updates
- Base FastAPI already provides WebSocket support.
- SSE can be done with `StreamingResponse` without extra dependencies.
- Optional quality-of-life packages:
  - `sse-starlette` for SSE helper classes
- Ensure compatible LangGraph + LangChain versions for `Graph.astream` and LLM streaming.

## Implementation guidance
- Add new request model for streaming if you want optional fields such as `metadata` or `stream_options`.
- Add a shared `run_stream` async helper used by both SSE and WebSocket endpoints.
- Keep `thread_id` usage intact to preserve Postgres memory.
- Return final persisted message from graph state at the end of stream.

## Proposed task breakdown
- Define streaming contracts for SSE and WebSocket events.
- Implement `POST /chat/stream` with async generator and `StreamingResponse`.
- Implement `WS /ws/chat` with `start` command and delta streaming.
- Add token-delta extraction strategy for `stream_mode="messages"`.
- Document dependencies and environment variables.

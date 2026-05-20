# Server (FastAPI + LangGraph)

## Overview
Production-oriented backend with:
- FastAPI application package under `server/app`
- LangGraph multi-agent orchestration with supervisor, general agent, and math agent
- WebSocket-first chat transport for streaming interactions
- SQLAlchemy persistence for conversations and messages
- Startup-safe idempotent table creation
- Structured JSON logging for requests, sockets, agents, and database operations

## Run
```bash
cd server
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend requires a WebSocket transport library at runtime. `requirements.txt` includes `websockets`, so reinstall dependencies after pulling backend changes.

## Folder Structure
```text
app/
  api/               HTTP routes and WebSocket controller
  agents/            LangGraph state, tools, and graph factory
  core/              Config, logging, database bootstrap
  db/                SQLAlchemy models
  repositories/      Persistence access layer
  schemas/           Request and response DTOs
  services/          Chat orchestration and LLM setup
main.py              Thin app entry point
requirements.txt     Python dependencies
```

## Environment
Create `.env` with any required overrides:
- `ENVIRONMENT`
- `LOG_LEVEL`
- `ALLOWED_ORIGINS`
- `DATABASE_URL`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `DB_HOST`
- `DB_PORT`
- `DB_SCHEMA`
- `OPENAI_API_KEY`
- `AZURE_OPENAI_ENDPOINT`
- `OPENAI_API_VERSION`
- `OPENAI_MODEL`
- `STREAM_CHUNK_SIZE`
- `STREAM_CHUNK_DELAY_MS`

PostgreSQL is required. You can either provide `DATABASE_URL` or the existing `DB_*` variables. Example using `DB_*` values:
```env
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=your_database
DB_HOST=your_host
DB_PORT=5432
DB_SCHEMA=public
```

Equivalent explicit connection string:
```env
DATABASE_URL=postgresql+psycopg://your_user:your_password@your_host:5432/your_database
```

On application startup, the server checks the configured database and creates required tables if they do not already exist.

If Azure OpenAI settings are not provided, the server falls back to a mock model so the architecture still runs locally.

## API Surface
### `GET /health`
Basic health and environment status.

### `GET /api/conversations`
Returns conversation summaries for the history sidebar.

### `GET /api/conversations/{conversation_id}`
Returns a full persisted conversation with messages.

### `WS /ws/chat`
Primary real-time interface.

Client events:
```json
{ "type": "chat.send", "conversation_id": "optional-id", "content": "Hello" }
{ "type": "conversation.load", "conversation_id": "conv-id" }
{ "type": "ping" }
```

Server events:
```json
{ "type": "conversation.list", "conversations": [] }
{ "type": "conversation.detail", "conversation_id": "conv-id", "messages": [] }
{ "type": "chat.chunk", "conversation_id": "conv-id", "message_id": "msg-id", "delta": "hi", "text": "hi" }
{ "type": "chat.done", "conversation_id": "conv-id", "message_id": "msg-id", "text": "full answer", "messages": [], "conversations": [] }
{ "type": "error", "error": "message" }
```

## Architecture
- `app/core/` - configuration, logging, database bootstrap
- `app/db/` - SQLAlchemy models
- `app/repositories/` - persistence access layer
- `app/agents/` - LangGraph state, tools, and graph factory
- `app/services/` - LLM setup and chat orchestration
- `app/api/routes/` - HTTP endpoints
- `app/api/websocket.py` - WebSocket controller

## Dependencies
Install backend dependencies with:
```bash
pip install -r requirements.txt
```

If WebSocket requests log `No supported WebSocket library detected`, your current virtual environment is missing the installed websocket runtime package. Re-run:
```bash
pip install -r requirements.txt
```

For PostgreSQL, ensure your database server is running and that the configured database already exists with valid credentials. Table creation is automatic, database creation is not.

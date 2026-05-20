# React + FastAPI Multi-Agent Chat

## Overview
Production-oriented chat application with:
- `client/` React + Vite frontend
- `server/` FastAPI + LangGraph backend
- Single chat interface with history sidebar
- WebSocket-based streaming communication
- Persistent conversation and message storage
- Structured server logging

## Repository Structure
```text
client/   React frontend UI
server/   FastAPI + LangGraph backend
```

## Architecture Summary
### Frontend
- Single chat workspace
- Conversation history sidebar
- Centralized WebSocket client
- Zustand state store for chat state

### Backend
- FastAPI app package under `server/app`
- LangGraph supervisor-driven multi-agent flow
- SQLAlchemy persistence layer with PostgreSQL-first configuration
- WebSocket controller for chat streaming
- Startup-safe idempotent table creation
- Structured JSON logging

## Quick Start
### 1. Start the server
```bash
cd server
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Create `server/.env` with a PostgreSQL connection string before startup:
```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/multi_agent_chat
```

### 2. Start the client
```bash
cd client
npm install
npm run dev
```

## Documentation
- `client/README.md` - frontend architecture and runtime flow
- `server/README.md` - backend architecture, API surface, and environment settings

## Default Local URLs
- Frontend: `http://localhost:8080`
- Backend: `http://localhost:8000`

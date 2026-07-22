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
### 1. Create environment files
At the repository root:
```bash
copy .env.example .env
```

Inside `server/`:
```bash
copy .env.example .env
```

Required service configuration:
- Root `.env`: optional frontend override such as `VITE_API_BASE_URL`
- `server/.env`: PostgreSQL connection settings and optional OpenAI or Azure OpenAI settings

### 2. Start the backend server
Open a terminal in `server/` and run:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Backend startup requirements:
- PostgreSQL must be running
- The target database must already exist
- Configure either `DATABASE_URL` or the individual `DB_*` values in `server/.env`
- If no OpenAI or Azure OpenAI values are set, the backend falls back to its mock model

Example `server/.env` database configuration:

```env
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=multi_agent_chat
DB_HOST=localhost
DB_PORT=5432
DB_SCHEMA=public
```

The backend will be available at `http://localhost:8000`.

### 3. Start the frontend server
Open a second terminal in `client/` and run:

```bash
npm install
npm run dev
```

Frontend runtime notes:
- Vite runs on `http://localhost:8080`
- By default the frontend uses the local Vite proxy for `/api` and `/ws`
- If you want the client to call a different backend directly, set `VITE_API_BASE_URL` in the root `.env`

### 4. Verify both services
- Frontend: `http://localhost:8080`
- Backend health endpoint: `http://localhost:8000/health`
- Backend API base: `http://localhost:8000/api`
- WebSocket endpoint: `ws://localhost:8000/ws/chat`

### 5. Daily restart workflow
After the initial setup, restart the services with:

Backend terminal in `server/`:
```bash
.venv\Scripts\activate
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Frontend terminal in `client/`:
```bash
npm run dev
```

## Documentation
- `client/README.md` - frontend architecture and runtime flow
- `server/README.md` - backend architecture, API surface, and environment settings

## Default Local URLs
- Frontend: `http://localhost:8080`
- Backend: `http://localhost:8000`

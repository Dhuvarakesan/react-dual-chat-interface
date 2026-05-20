from app.agents.factory import MultiAgentGraph
from app.core.checkpointer import AsyncCompatPostgresSaver, create_checkpointer
from app.core.config import get_settings
from app.services.chat_service import ChatService
from app.services.llm import create_chat_model


_chat_service: ChatService | None = None
_checkpointer: AsyncCompatPostgresSaver | None = None


def initialize_services() -> ChatService:
    global _chat_service, _checkpointer

    if _chat_service is not None:
        return _chat_service

    settings = get_settings()
    _checkpointer = create_checkpointer(settings.resolved_database_url)
    _checkpointer.setup()

    graph = MultiAgentGraph(model=create_chat_model(), checkpointer=_checkpointer)
    _chat_service = ChatService(graph=graph)
    return _chat_service


def get_chat_service() -> ChatService:
    if _chat_service is None:
        return initialize_services()
    return _chat_service


def close_services() -> None:
    global _chat_service, _checkpointer

    if _checkpointer is not None:
        _checkpointer.close()

    _chat_service = None
    _checkpointer = None

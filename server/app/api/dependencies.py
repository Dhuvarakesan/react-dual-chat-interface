from functools import lru_cache

from app.agents.factory import MultiAgentGraph
from app.services.chat_service import ChatService
from app.services.llm import create_chat_model


@lru_cache(maxsize=1)
def get_chat_service() -> ChatService:
    graph = MultiAgentGraph(model=create_chat_model())
    return ChatService(graph=graph)

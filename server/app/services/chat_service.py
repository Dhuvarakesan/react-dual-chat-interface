from __future__ import annotations

import asyncio
from dataclasses import dataclass

from langchain_core.messages import HumanMessage

from app.agents.factory import MultiAgentGraph
from app.core.config import get_settings
from app.core.database import session_scope
from app.core.logging import get_logger
from app.repositories.chat_repository import ChatRepository
from app.schemas.chat import ConversationDetailDTO, ConversationSummaryDTO, MessageDTO


LOGGER = get_logger("app.services.chat")


@dataclass
class GeneratedResponse:
    conversation_id: str
    message_id: str
    assistant_text: str
    agent_name: str


class ChatService:
    def __init__(self, graph: MultiAgentGraph) -> None:
        self.graph = graph
        self.settings = get_settings()

    def list_conversations(self) -> list[ConversationSummaryDTO]:
        with session_scope() as session:
            repository = ChatRepository(session)
            rows = repository.list_conversations()
            return [
                ConversationSummaryDTO(
                    id=conversation.id,
                    title=conversation.title,
                    created_at=conversation.created_at,
                    updated_at=conversation.updated_at,
                    message_count=message_count,
                    metadata=conversation.metadata_json,
                )
                for conversation, message_count in rows
            ]

    def get_conversation(self, conversation_id: str) -> ConversationDetailDTO | None:
        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_conversation(conversation_id)
            if conversation is None:
                return None

            return ConversationDetailDTO(
                id=conversation.id,
                title=conversation.title,
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
                message_count=len(conversation.messages),
                metadata=conversation.metadata_json,
                messages=[
                    MessageDTO(
                        id=message.id,
                        role=message.role,
                        content=message.content,
                        created_at=message.created_at,
                        agent_name=message.agent_name,
                        metadata=message.metadata_json,
                    )
                    for message in conversation.messages
                ],
            )

    async def create_response(self, conversation_id: str | None, content: str) -> GeneratedResponse:
        title = self._build_title(content)

        with session_scope() as session:
            repository = ChatRepository(session)
            conversation = repository.get_or_create_conversation(conversation_id=conversation_id, title=title)
            repository.add_message(conversation.id, role="user", content=content, metadata={"source": "websocket"})

        LOGGER.info("agent execution started", extra={"conversation_id": conversation.id})
        state = await self.graph.ainvoke([HumanMessage(content=content)])
        assistant_text = getattr(state.get("messages", [])[-1], "content", "")
        agent_name = state.get("selected_agent", "general")

        with session_scope() as session:
            repository = ChatRepository(session)
            assistant_message = repository.add_message(
                conversation.id,
                role="assistant",
                content=assistant_text,
                agent_name=agent_name,
                metadata={"source": "langgraph"},
            )

        LOGGER.info(
            "agent execution completed",
            extra={"conversation_id": conversation.id, "agent_name": agent_name, "assistant_length": len(assistant_text)},
        )
        return GeneratedResponse(
            conversation_id=conversation.id,
            message_id=assistant_message.id,
            assistant_text=assistant_text,
            agent_name=agent_name,
        )

    async def stream_response(self, conversation_id: str | None, content: str):
        result = await self.create_response(conversation_id=conversation_id, content=content)
        previous = ""
        chunk_size = self.settings.stream_chunk_size
        delay = self.settings.stream_chunk_delay_ms / 1000

        for index in range(0, len(result.assistant_text), chunk_size):
            current = result.assistant_text[: index + chunk_size]
            delta = current[len(previous) :]
            previous = current
            yield result, delta, current
            await asyncio.sleep(delay)

        if not result.assistant_text:
            yield result, "", ""

    @staticmethod
    def _build_title(content: str) -> str:
        trimmed = content.strip()
        if not trimmed:
            return "New conversation"
        return trimmed[:40] + ("..." if len(trimmed) > 40 else "")
